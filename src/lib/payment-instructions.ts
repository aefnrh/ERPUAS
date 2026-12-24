export function getPaymentInstructions() {
  const bank = process.env.PAYMENT_BANK_NAME?.trim();
  const accountNumber = process.env.PAYMENT_ACCOUNT_NUMBER?.trim();
  const accountHolder = process.env.PAYMENT_ACCOUNT_HOLDER?.trim();
  const configured = [bank, accountNumber, accountHolder].filter(Boolean).length;

  if (configured !== 3) return null;
  if (
    bank!.length > 100 ||
    accountHolder!.length > 120 ||
    !/^[0-9 -]{5,34}$/.test(accountNumber!)
  ) {
    throw new Error("Konfigurasi rekening pembayaran tidak valid.");
  }

  return { bank: bank!, accountNumber: accountNumber!, accountHolder: accountHolder! };
}
