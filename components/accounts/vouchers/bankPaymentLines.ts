type Account = { _id: string; accountId?: string | { _id: string } };
type PaymentLine = { voucherAccountId: string | null; amount: number; narration: string };
type VoucherLine = { accountId: string; debit: number; credit: number; narration: string };

export function buildBankPaymentLines(
  accounts: Account[],
  bankId: string,
  lines: PaymentLine[],
): VoucherLine[] {
  const accountId = (id: string | null) => {
    const account = accounts.find((item) => item._id === id);
    return typeof account?.accountId === "object" ? account.accountId._id : account?.accountId;
  };
  const bankAccountId = accountId(bankId);
  if (!bankAccountId) throw new Error("The selected bank is not linked to an account head.");
  if (!lines.length || lines.some((line) => !line.voucherAccountId || !Number.isFinite(line.amount) || line.amount <= 0)) {
    throw new Error("Choose an account and enter a positive amount on every line.");
  }
  const result = lines.map((line) => {
    const id = accountId(line.voucherAccountId);
    if (!id) throw new Error("A selected voucher account is not linked to an account head.");
    return { accountId: id, debit: Number(line.amount), credit: 0, narration: line.narration || "" };
  });
  result.push({
    accountId: bankAccountId,
    debit: 0,
    credit: result.reduce((sum, line) => sum + line.debit, 0),
    narration: "Bank payment",
  });
  return result;
}
