export type VoucherType = "Journal" | "Contra" | "BankPayment" | "CashPayment" | "BankReceive" | "CashReceive";

export type VoucherAccount = {
  _id: string;
  name?: string;
  accountId?: string | { _id: string; name?: string; code?: string };
  role: "Bank" | "Cash" | "Ledger";
  allowedVoucherTypes?: string[];
  isActive?: boolean;
};

export type Entry = {
  id: string;
  accountId: string;
  toAccountId: string;
  debit: number;
  credit: number;
  amount: number;
  narration: string;
};

export function chartAccountId(account?: VoucherAccount): string {
  return typeof account?.accountId === "object" ? account.accountId._id : account?.accountId || "";
}

export function accountLabel(account: VoucherAccount): string {
  const head = typeof account.accountId === "object" ? account.accountId : null;
  return [head?.code, head?.name || account.name || "Unmapped account"].filter(Boolean).join(" · ");
}

export function supportsVoucher(types: string[] | undefined, type: VoucherType): boolean {
  return !types?.length || types.includes(type) || types.includes("All");
}

export function buildVoucherLines(type: VoucherType, accounts: VoucherAccount[], entries: Entry[], settlementId: string) {
  const resolve = (voucherAccountId: string) => {
    const account = accounts.find((item) => item._id === voucherAccountId);
    const head = chartAccountId(account);
    if (!account || !head) throw new Error("Choose a voucher account linked to an account head.");
    return head;
  };
  if (!entries.length) throw new Error("Add at least one entry.");
  if (type === "Journal") {
    const result = entries.map((entry) => {
      if (!Number.isFinite(entry.debit) || !Number.isFinite(entry.credit) || entry.debit < 0 || entry.credit < 0 ||
          (entry.debit > 0) === (entry.credit > 0)) {
        throw new Error("Each journal line needs either a positive debit or a positive credit.");
      }
      return { accountId: resolve(entry.accountId), debit: entry.debit, credit: entry.credit, narration: entry.narration.trim() };
    });
    const debit = result.reduce((sum, line) => sum + line.debit, 0);
    const credit = result.reduce((sum, line) => sum + line.credit, 0);
    if (Math.abs(debit - credit) > 0.005) throw new Error("Debit and credit totals must match.");
    return result;
  }
  if (type === "Contra") {
    return entries.flatMap((entry) => {
      if (!Number.isFinite(entry.amount) || entry.amount <= 0) throw new Error("Enter a positive amount for every transfer.");
      const from = resolve(entry.accountId);
      const to = resolve(entry.toAccountId);
      if (from === to) throw new Error("The transfer accounts must be different.");
      return [
        { accountId: from, debit: 0, credit: entry.amount, narration: entry.narration.trim() },
        { accountId: to, debit: entry.amount, credit: 0, narration: entry.narration.trim() },
      ];
    });
  }
  const settlement = resolve(settlementId);
  const payment = type === "BankPayment" || type === "CashPayment";
  const lines = entries.map((entry) => {
    if (!Number.isFinite(entry.amount) || entry.amount <= 0) throw new Error("Enter a positive amount on every line.");
    const accountId = resolve(entry.accountId);
    if (accountId === settlement) throw new Error("The entry account must be different from the selected bank or cash account.");
    return { accountId, debit: payment ? entry.amount : 0, credit: payment ? 0 : entry.amount, narration: entry.narration.trim() };
  });
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  lines.push({ accountId: settlement, debit: payment ? 0 : total, credit: payment ? total : 0, narration: payment ? "Payment" : "Receipt" });
  return lines;
}
