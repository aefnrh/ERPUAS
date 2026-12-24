import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const lingkunganSchema = z.enum(["sandbox", "production"]);

export type MidtransEnvironment = z.infer<typeof lingkunganSchema>;

export type MidtransConfig = {
  environment: MidtransEnvironment;
  serverKey: string;
};

export type MidtransFailureReason =
  | "network"
  | "http_error"
  | "invalid_json"
  | "unexpected_response"
  | "unsafe_redirect_url";

export class MidtransApiError extends Error {
  constructor(
    readonly reason: MidtransFailureReason,
    readonly httpStatus?: number,
    readonly providerStatusCode?: string,
    readonly redirectHost?: string,
    readonly redirectPathPrefix?: string,
    readonly expectedRedirectHost?: string,
  ) {
    super("Permintaan ke Midtrans gagal.");
  }
}

export const midtransNotificationSchema = z.object({
  order_id: z.string().min(1).max(50),
  status_code: z.string().min(1).max(10),
  gross_amount: z.string().regex(/^\d+(?:\.\d{1,2})?$/),
  signature_key: z.string().regex(/^[a-f\d]{128}$/i),
}).passthrough();

const transactionStatusSchema = z.object({
  order_id: z.string().min(1).max(50),
  gross_amount: z.string().regex(/^\d+(?:\.\d{1,2})?$/),
  currency: z.literal("IDR"),
  transaction_status: z.string().min(1).max(50),
  fraud_status: z.string().max(50).nullish(),
  transaction_id: z.string().max(100).nullish(),
  payment_type: z.string().max(50).nullish(),
}).passthrough();

const cancelResponseSchema = z.object({
  order_id: z.string().min(1).max(50),
  transaction_status: z.string().min(1).max(50),
}).passthrough();

export type MidtransTransactionStatus = z.infer<typeof transactionStatusSchema>;

export function getMidtransConfig(): MidtransConfig | null {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) return null;

  const lingkungan = lingkunganSchema.safeParse(
    process.env.MIDTRANS_ENVIRONMENT?.trim(),
  );
  if (!lingkungan.success) {
    throw new Error("MIDTRANS_ENVIRONMENT harus diisi dengan sandbox atau production.");
  }

  return { environment: lingkungan.data, serverKey };
}

export function isMidtransConfigured() {
  return getMidtransConfig() !== null;
}

export function validateMidtransRedirectUrl(
  value: string,
  environment: MidtransEnvironment,
) {
  let url: URL;
  try {
    url = new URL(value);
  } catch (error) {
    if (error instanceof TypeError) return null;
    throw error;
  }

  const expectedHost = expectedMidtransRedirectHost(environment);
  const pathValid =
    /^\/snap\/v2\/vtweb\/[^/]+\/?$/.test(url.pathname) ||
    /^\/snap\/v4\/redirection\/[^/]+\/?$/.test(url.pathname);
  if (
    url.protocol !== "https:" ||
    url.host !== expectedHost ||
    url.username ||
    url.password ||
    !pathValid
  ) {
    return null;
  }
  return url.toString();
}

function expectedMidtransRedirectHost(environment: MidtransEnvironment) {
  return environment === "sandbox"
    ? "app.sandbox.midtrans.com"
    : "app.midtrans.com";
}

export function verifikasiSignatureMidtrans(
  notification: z.infer<typeof midtransNotificationSchema>,
  serverKey: string,
) {
  const signature = Buffer.from(notification.signature_key, "hex");
  const expected = createHash("sha512")
    .update(
      `${notification.order_id}${notification.status_code}${notification.gross_amount}${serverKey}`,
    )
    .digest();
  return signature.length === expected.length && timingSafeEqual(signature, expected);
}

function kodeStatusProvider(value: unknown) {
  const parsed = z.object({
    status_code: z.union([z.string().max(10), z.number().int()]).optional(),
  }).safeParse(value);
  return parsed.success && parsed.data.status_code !== undefined
    ? String(parsed.data.status_code)
    : undefined;
}

function baseUrl(environment: MidtransEnvironment) {
  return environment === "sandbox"
    ? "https://api.sandbox.midtrans.com"
    : "https://api.midtrans.com";
}

function snapBaseUrl(environment: MidtransEnvironment) {
  return environment === "sandbox"
    ? "https://app.sandbox.midtrans.com"
    : "https://app.midtrans.com";
}

async function midtransRequest(
  config: MidtransConfig,
  path: string,
  init: RequestInit,
  service: "api" | "snap" = "api",
): Promise<unknown> {
  let response: Response;
  try {
    const base = service === "snap"
      ? snapBaseUrl(config.environment)
      : baseUrl(config.environment);
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${config.serverKey}:`).toString("base64")}`,
        ...init.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      ["AbortError", "TimeoutError", "TypeError"].includes(error.name)
    ) {
      throw new MidtransApiError("network");
    }
    throw error;
  }

  if (!response.ok) {
    let providerStatusCode: string | undefined;
    try {
      providerStatusCode = kodeStatusProvider(await response.json());
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    throw new MidtransApiError("http_error", response.status, providerStatusCode);
  }
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new MidtransApiError("invalid_json", response.status);
    }
    throw error;
  }
}

export async function buatSnapTransaction(
  config: MidtransConfig,
  body: Record<string, unknown>,
) {
  const response = await midtransRequest(config, "/snap/v1/transactions", {
    method: "POST",
    body: JSON.stringify(body),
  }, "snap");
  const parsed = z.object({
    token: z.string().min(1),
    redirect_url: z.string().url(),
  }).safeParse(response);
  if (!parsed.success) {
    throw new MidtransApiError(
      "unexpected_response",
      200,
      kodeStatusProvider(response),
    );
  }

  const redirectUrl = validateMidtransRedirectUrl(
    parsed.data.redirect_url,
    config.environment,
  );
  if (!redirectUrl) {
    const receivedUrl = new URL(parsed.data.redirect_url);
    throw new MidtransApiError(
      "unsafe_redirect_url",
      200,
      kodeStatusProvider(response),
      receivedUrl.host,
      receivedUrl.pathname.split("/").slice(0, 4).join("/"),
      expectedMidtransRedirectHost(config.environment),
    );
  }
  return redirectUrl;
}

export async function ambilStatusMidtrans(
  config: MidtransConfig,
  orderId: string,
) {
  const response = await midtransRequest(
    config,
    `/v2/${encodeURIComponent(orderId)}/status`,
    { method: "GET" },
  );
  const parsed = transactionStatusSchema.safeParse(response);
  if (!parsed.success) {
    throw new MidtransApiError(
      "unexpected_response",
      200,
      kodeStatusProvider(response),
    );
  }
  return parsed.data;
}

export async function batalkanSnapTransaction(
  config: MidtransConfig,
  orderId: string,
) {
  const response = await midtransRequest(
    config,
    `/v2/${encodeURIComponent(orderId)}/cancel`,
    { method: "POST" },
  );
  const parsed = cancelResponseSchema.safeParse(response);
  if (!parsed.success || parsed.data.order_id !== orderId) {
    throw new MidtransApiError(
      "unexpected_response",
      200,
      kodeStatusProvider(response),
    );
  }
  return parsed.data;
}

export function waktuMidtransJakarta(date: Date) {
  const jakartaWallTime = new Date(date.getTime() + 7 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  return `${jakartaWallTime} +0700`;
}
