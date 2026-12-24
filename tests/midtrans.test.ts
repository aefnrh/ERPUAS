import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  ambilStatusMidtrans,
  batalkanSnapTransaction,
  buatSnapTransaction,
  MidtransApiError,
  type MidtransConfig,
  midtransNotificationSchema,
  validateMidtransRedirectUrl,
  verifikasiSignatureMidtrans,
  waktuMidtransJakarta,
} from "../src/lib/midtrans";

const serverKey = "sandbox-server-key";

function notification(grossAmount = "25000.00") {
  const orderId = "TGL-3f45-1a2b";
  const statusCode = "200";
  return midtransNotificationSchema.parse({
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    signature_key: createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex"),
  });
}

test("verifies Midtrans signatures and rejects tampered amounts", () => {
  const validNotification = notification();
  assert.equal(verifikasiSignatureMidtrans(validNotification, serverKey), true);
  assert.equal(
    verifikasiSignatureMidtrans(
      { ...validNotification, gross_amount: "25001.00" },
      serverKey,
    ),
    false,
  );
});

test("accepts only the configured Snap host and redirect path", () => {
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com/snap/v2/vtweb/token",
      "sandbox",
    ),
    "https://app.sandbox.midtrans.com/snap/v2/vtweb/token",
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com/snap/v4/redirection/token",
      "sandbox",
    ),
    "https://app.sandbox.midtrans.com/snap/v4/redirection/token",
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com.attacker.example/snap/v2/vtweb/token",
      "sandbox",
    ),
    null,
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com:8443/snap/v2/vtweb/token",
      "sandbox",
    ),
    null,
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com/snap/v2/other/token",
      "sandbox",
    ),
    null,
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com/snap/v4/redirectionevil/token",
      "sandbox",
    ),
    null,
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com/snap/v4/redirection/",
      "sandbox",
    ),
    null,
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.sandbox.midtrans.com/snap/v2/vtweb/token",
      "production",
    ),
    null,
  );
  assert.equal(
    validateMidtransRedirectUrl(
      "https://app.midtrans.com/snap/v2/vtweb/token",
      "production",
    ),
    "https://app.midtrans.com/snap/v2/vtweb/token",
  );
});

test("formats Snap expiry start time in Jakarta time", () => {
  assert.equal(
    waktuMidtransJakarta(new Date("2026-01-02T03:04:05.000Z")),
    "2026-01-02 10:04:05 +0700",
  );
});

test("uses Snap and Core API hosts for their respective requests", async () => {
  const originalFetch = globalThis.fetch;
  const hosts: string[] = [];
  globalThis.fetch = async (input) => {
    hosts.push(new URL(String(input)).hostname);
    const response = hosts.length === 1
      ? {
          token: "snap-token",
          redirect_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token",
        }
      : hosts.length === 2
        ? {
            order_id: "TGL-3f45-1a2b",
            gross_amount: "25000.00",
            currency: "IDR",
            transaction_status: "pending",
          }
        : { order_id: "TGL-3f45-1a2b", transaction_status: "cancel" };
    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const config: MidtransConfig = {
      environment: "sandbox",
      serverKey,
    };
    const redirectUrl = await buatSnapTransaction(config, {
      transaction_details: { order_id: "TGL-3f45-1a2b", gross_amount: 25000 },
    });
    const status = await ambilStatusMidtrans(config, "TGL-3f45-1a2b");
    const cancellation = await batalkanSnapTransaction(config, "TGL-3f45-1a2b");
    assert.equal(
      redirectUrl,
      "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token",
    );
    assert.equal(status.transaction_status, "pending");
    assert.equal(cancellation.transaction_status, "cancel");
    assert.deepEqual(hosts, [
      "app.sandbox.midtrans.com",
      "api.sandbox.midtrans.com",
      "api.sandbox.midtrans.com",
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("exposes safe HTTP error codes without retaining provider messages", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({
      status_code: "401",
      status_message: "Access denied; do not log this provider message.",
    }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });

  try {
    await assert.rejects(
      buatSnapTransaction({ environment: "sandbox", serverKey }, {}),
      (error: unknown) => {
        assert.ok(error instanceof MidtransApiError);
        assert.equal(error.reason, "http_error");
        assert.equal(error.httpStatus, 401);
        assert.equal(error.providerStatusCode, "401");
        assert.equal(error.message, "Permintaan ke Midtrans gagal.");
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("classifies malformed successful API responses without exposing their body", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({
      status_code: "200",
      status_message: "Do not expose this message.",
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  try {
    await assert.rejects(
      buatSnapTransaction({ environment: "sandbox", serverKey }, {}),
      (error: unknown) => {
        assert.ok(error instanceof MidtransApiError);
        assert.equal(error.reason, "unexpected_response");
        assert.equal(error.httpStatus, 200);
        assert.equal(error.providerStatusCode, "200");
        assert.equal(error.message, "Permintaan ke Midtrans gagal.");
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("diagnoses Snap redirect environment mismatch without logging its token", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({
      token: "private-snap-token",
      redirect_url:
        "https://app.sandbox.midtrans.com/snap/v4/redirection/private-snap-token",
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  try {
    await assert.rejects(
      buatSnapTransaction({ environment: "production", serverKey }, {}),
      (error: unknown) => {
        assert.ok(error instanceof MidtransApiError);
        assert.equal(error.reason, "unsafe_redirect_url");
        assert.equal(error.redirectHost, "app.sandbox.midtrans.com");
        assert.equal(error.redirectPathPrefix, "/snap/v4/redirection");
        assert.equal(error.expectedRedirectHost, "app.midtrans.com");
        assert.equal(error.message.includes("private-snap-token"), false);
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
