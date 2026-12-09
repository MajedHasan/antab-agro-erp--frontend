"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Plus, RotateCcw, Save, Search, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  accountLabel, buildVoucherLines, chartAccountId, supportsVoucher,
  type Entry, type VoucherAccount, type VoucherType,
} from "./voucherSubmission";

type Option = { _id: string; name: string; isActive?: boolean; voucherTypes?: string[]; requiresReference?: boolean; direction?: string };
type Supplier = { _id: string; supplierName?: string; ownerName?: string; accountId?: string | { _id: string } };
type WorkOrder = { _id: string; workOrderNo?: string; status?: string };
type SelectOption = { value: string; label: string };

const config: Record<VoucherType, { title: string; href: string; prefix: string; category: string }> = {
  Journal: { title: "Journal voucher", href: "/accounts/vouchers/journal", prefix: "JV", category: "Journal" },
  Contra: { title: "Contra voucher", href: "/accounts/vouchers/contra", prefix: "CT", category: "Contra" },
  BankPayment: { title: "Bank payment voucher", href: "/accounts/vouchers/payment/bank", prefix: "BP", category: "Purchase" },
  CashPayment: { title: "Cash payment voucher", href: "/accounts/vouchers/payment/cash", prefix: "CP", category: "Purchase" },
  BankReceive: { title: "Bank receive voucher", href: "/accounts/vouchers/receive/bank", prefix: "BR", category: "Sales" },
  CashReceive: { title: "Cash receive voucher", href: "/accounts/vouchers/receive/cash", prefix: "CR", category: "Sales" },
};
const categories = ["Purchase", "Sales", "Production", "Adjustment", "Journal", "Contra", "BankReceive", "BankPayment", "CashReceive", "CashPayment"];
const emptyEntry = (id: string): Entry => ({ id, accountId: "", toAccountId: "", debit: 0, credit: 0, amount: 0, narration: "" });
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const voucherNumber = (prefix: string) => {
  const date = new Date();
  return `${prefix}-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}-${Math.floor(1000 + Math.random() * 9000)}`;
};
const money = (amount: number) => new Intl.NumberFormat("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
const errorMessage = (error: unknown, fallback: string) => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = error.response;
    if (typeof response === "object" && response !== null && "data" in response) {
      const data = response.data;
      if (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string") return data.message;
    }
  }
  return error instanceof Error ? error.message : fallback;
};

async function loadAll<T>(url: string, params: Record<string, string> = {}): Promise<T[]> {
  const result: T[] = [];
  let page = 1;
  for (;;) {
    const response = await api.get(url, { params: { ...params, limit: 200, page } });
    const data = response.data?.data;
    const total = response.data?.total;
    if (!Array.isArray(data) || typeof total !== "number") throw new Error(`Unexpected response from ${url}`);
    result.push(...data);
    if (result.length >= total) return result;
    if (!data.length) throw new Error(`Could not load all records from ${url}`);
    page++;
  }
}

function SearchSelect({ value, options, onChange, placeholder, label }: {
  value: string; options: SelectOption[]; onChange: (value: string) => void; placeholder: string; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = options.filter((option) => words.every((word) => option.label.toLowerCase().includes(word)));
  const selected = options.find((option) => option.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={label} aria-expanded={open} className="h-9 w-full justify-between px-3 text-left font-normal">
          <span className="truncate">{selected?.label || placeholder}</span><ChevronDown className="ml-1 h-4 w-4 shrink-0 text-slate-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(26rem,calc(100vw-2rem))] p-0">
        <div className="relative border-b"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input autoFocus aria-label={`Search ${label}`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or account code" className="h-10 rounded-none border-0 pl-9 shadow-none" /></div>
        <div className="max-h-64 overflow-y-auto p-1" role="listbox" aria-label={label}>
          {filtered.length ? filtered.map((option) => (
            <button type="button" role="option" aria-selected={value === option.value} key={option.value} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-emerald-50 focus:bg-emerald-50" onClick={() => { onChange(option.value); setOpen(false); setQuery(""); }}>{option.label}</button>
          )) : <p className="p-3 text-sm text-slate-500">No matching options.</p>}
        </div>
        <div className="border-t px-3 py-2 text-xs text-slate-500">{filtered.length} of {options.length} available</div>
      </PopoverContent>
    </Popover>
  );
}

export default function VoucherSubmitForm({ type }: { type: VoucherType }) {
  const meta = config[type];
  const isJournal = type === "Journal";
  const isContra = type === "Contra";
  const isPayment = type === "BankPayment" || type === "CashPayment";
  const hasSettlement = !isJournal && !isContra;
  const settlementRole = type.startsWith("Bank") ? "Bank" : "Cash";
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [narration, setNarration] = useState("");
  const [category, setCategory] = useState(meta.category);
  const [department, setDepartment] = useState("");
  const [branch, setBranch] = useState("");
  const [project, setProject] = useState("");
  const [documentReference, setDocumentReference] = useState("");
  const [partyId, setPartyId] = useState("");
  const [modeId, setModeId] = useState("");
  const [journalTypeId, setJournalTypeId] = useState("");
  const [settlementId, setSettlementId] = useState("");
  const [entries, setEntries] = useState<Entry[]>([emptyEntry("line-1"), ...(isJournal ? [emptyEntry("line-2")] : [])]);
  const sequence = useRef(2);
  const [accounts, setAccounts] = useState<VoucherAccount[]>([]);
  const [parties, setParties] = useState<Option[]>([]);
  const [modes, setModes] = useState<Option[]>([]);
  const [journalTypes, setJournalTypes] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [balanceError, setBalanceError] = useState("");
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState("");
  const [supplierOptions, setSupplierOptions] = useState<Supplier[]>([]);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [workOrderId, setWorkOrderId] = useState("");
  const [supplierError, setSupplierError] = useState("");
  const [settingUpSupplier, setSettingUpSupplier] = useState(false);
  const autoSupplierAccount = useRef("");
  const selectedSupplierId = useRef("");

  useEffect(() => { setNumber(voucherNumber(meta.prefix)); setDate(today()); }, [meta.prefix]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    Promise.all([
      loadAll<VoucherAccount>("/voucher-accounts"),
      hasSettlement ? loadAll<Option>("/voucher-parties") : Promise.resolve([]),
      hasSettlement ? loadAll<Option>("/payment-modes") : Promise.resolve([]),
      isJournal ? loadAll<Option>("/journal-voucher-types") : Promise.resolve([]),
    ]).then(([allAccounts, allParties, allModes, types]) => {
      if (!active) return;
      setAccounts(allAccounts);
      setParties(allParties.filter((item) => item.isActive !== false && supportsVoucher(item.voucherTypes, type) && item.direction === (isPayment ? "Payment" : "Receive")));
      setModes(allModes.filter((item) => item.isActive !== false && supportsVoucher(item.voucherTypes, type)));
      setJournalTypes(types.filter((item) => item.isActive !== false));
    }).catch((error: unknown) => {
      if (active) setLoadError(errorMessage(error, "Could not load voucher setup."));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, hasSettlement, isJournal, isPayment, reload]);

  const availableAccounts = useMemo(() => accounts.filter((account) => account.isActive !== false && supportsVoucher(account.allowedVoucherTypes, type)), [accounts, type]);
  const options = useMemo(() => availableAccounts.map((account) => ({ value: account._id, label: accountLabel(account) })), [availableAccounts]);
  const settlementOptions = useMemo(() => availableAccounts.filter((account) => account.role === settlementRole).map((account) => ({ value: account._id, label: accountLabel(account) })), [availableAccounts, settlementRole]);
  const selectedSettlement = availableAccounts.find((account) => account._id === settlementId);
  const selectedMode = modes.find((mode) => mode._id === modeId);
  const selectedParty = parties.find((party) => party._id === partyId);
  const supplierParty = isPayment && Boolean(selectedParty && /supplier/i.test(selectedParty.name));
  const debit = entries.reduce((sum, entry) => sum + entry.debit, 0);
  const credit = entries.reduce((sum, entry) => sum + entry.credit, 0);
  const amount = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const settlementAccountId = chartAccountId(selectedSettlement);

  useEffect(() => {
    let active = true;
    setBalance(null);
    setBalanceError("");
    if (!settlementAccountId || !date) { setBalanceLoading(false); return; }
    setBalanceLoading(true);
    const end = new Date(`${date}T23:59:59.999`);
    api.get(`/ledger/${settlementAccountId}/summary`, { params: { to: end.toISOString(), includeChildren: false } })
      .then((response) => {
        if (!active) return;
        const value = response.data?.data?.closingBalance;
        if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Ledger balance was not returned.");
        setBalance(value);
      })
      .catch((error: unknown) => { if (active) setBalanceError(errorMessage(error, "Could not load the ledger balance.")); })
      .finally(() => { if (active) setBalanceLoading(false); });
    return () => { active = false; };
  }, [settlementAccountId, date]);

  useEffect(() => {
    let active = true;
    if (!supplierParty || supplierQuery.trim().length < 2) { setSupplierOptions([]); return; }
    const timer = window.setTimeout(() => {
      loadAll<Supplier>("/supplier", { q: supplierQuery.trim() })
        .then((items) => { if (active) { setSupplierOptions(items); setSupplierError(""); } })
        .catch((error: unknown) => { if (active) setSupplierError(errorMessage(error, "Could not search suppliers.")); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [supplierParty, supplierQuery]);

  useEffect(() => {
    let active = true;
    setWorkOrders([]);
    setWorkOrderId("");
    if (!supplier) return;
    loadAll<WorkOrder>("/workorders", { supplier: supplier._id })
      .then((items) => { if (active) { setWorkOrders(items); setSupplierError(""); } })
      .catch((error: unknown) => { if (active) setSupplierError(errorMessage(error, "Could not load work orders.")); });
    return () => { active = false; };
  }, [supplier]);

  const supplierHeadId = typeof supplier?.accountId === "object" ? supplier.accountId._id : supplier?.accountId || "";
  const supplierVoucherAccount = availableAccounts.find((item) => chartAccountId(item) === supplierHeadId);
  const clearSupplier = () => {
    selectedSupplierId.current = "";
    const previous = autoSupplierAccount.current;
    autoSupplierAccount.current = "";
    if (previous) setEntries((current) => current.map((entry, index) => index === 0 && entry.accountId === previous ? { ...entry, accountId: "" } : entry));
    setSupplier(null);
  };
  const chooseSupplier = (item: Supplier) => {
    selectedSupplierId.current = item._id;
    setSupplier(item);
    setSupplierQuery(item.supplierName || item.ownerName || "");
    setSupplierOptions([]);
    const headId = typeof item.accountId === "object" ? item.accountId._id : item.accountId;
    const match = availableAccounts.find((account) => chartAccountId(account) === headId);
    if (match && entries[0] && !entries[0].accountId) {
      autoSupplierAccount.current = match._id;
      setEntries((current) => current.map((entry, index) => index === 0 && !entry.accountId ? { ...entry, accountId: match._id } : entry));
    }
  };
  const setupSupplier = async () => {
    if (!supplier) return;
    setSettingUpSupplier(true);
    try {
      let headId = supplierHeadId;
      if (!headId) {
        const response = await api.post("/accounts/auto-entity", { entityType: "Supplier", entityId: supplier._id, name: supplier.supplierName || supplier.ownerName || "Supplier" });
        headId = response.data?.data?._id;
        if (!headId) throw new Error("The supplier account was not returned.");
        await api.put(`/supplier/${supplier._id}`, { accountId: headId });
        if (selectedSupplierId.current === supplier._id) setSupplier({ ...supplier, accountId: headId });
      }
      if (!headId) throw new Error("The supplier account was not returned.");
      const existing = accounts.find((item) => chartAccountId(item) === headId);
      if (existing) throw new Error("This supplier account already exists in Voucher Admin; enable it for this voucher type there.");
      const response = await api.post("/voucher-accounts", { accountId: headId, role: "Ledger", allowedVoucherTypes: [type], isActive: true });
      const created: VoucherAccount = response.data?.data;
      if (!created?._id) throw new Error("The voucher account was not returned.");
      const normalized = { ...created, accountId: { _id: headId, name: supplier.supplierName || supplier.ownerName || "Supplier" } };
      setAccounts((current) => [...current, normalized]);
      if (selectedSupplierId.current === supplier._id) {
        setSupplier({ ...supplier, accountId: headId });
      }
      toast.success("Supplier ledger is available. Select it in the entry.");
    } catch (error) {
      toast.error(errorMessage(error, "Could not set up the supplier ledger."));
    } finally { setSettingUpSupplier(false); }
  };

  const updateEntry = (id: string, patch: Partial<Entry>) => setEntries((current) => current.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
  const reset = () => {
    setNumber(voucherNumber(meta.prefix)); setDate(today()); setReference(""); setNarration(""); setCategory(meta.category);
    setDepartment(""); setBranch(""); setProject(""); setDocumentReference(""); setPartyId(""); setModeId(""); setJournalTypeId(""); setSettlementId("");
    selectedSupplierId.current = ""; autoSupplierAccount.current = "";
    setSupplier(null); setSupplierQuery(""); setSupplierError(""); setWorkOrderId("");
    setEntries([emptyEntry("line-1"), ...(isJournal ? [emptyEntry("line-2")] : [])]);
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!number.trim() || !date) return toast.error("Enter the voucher number and date.");
    if (hasSettlement && !modeId) return toast.error("Select a mode.");
    if (selectedMode?.requiresReference && !reference.trim()) return toast.error("This mode requires a reference number.");
    if (hasSettlement && !settlementOptions.some((option) => option.value === settlementId)) return toast.error(`Select a ${settlementRole.toLowerCase()} account.`);
    let lines;
    try { lines = buildVoucherLines(type, availableAccounts, entries, settlementId); }
    catch (error) { return toast.error(errorMessage(error, "Check the voucher entries.")); }
    const payload = {
      voucherNo: number.trim(), date, type, reference: reference.trim() || undefined, narration: narration.trim() || undefined,
      transactionCategory: category, department: department.trim() || undefined, branch: branch.trim() || undefined,
      project: project.trim() || undefined, documentReference: documentReference.trim() || undefined,
      source: supplier?._id || partyId || undefined, sourceModel: supplier ? "Supplier" : partyId ? "VoucherParty" : undefined,
      mode: modeId || undefined, journalVoucherTypeId: journalTypeId || undefined,
      workOrderId: supplier && workOrderId ? workOrderId : undefined,
      bankVaId: hasSettlement ? settlementId : undefined, lines, status: "Pending",
    };
    setSaving(true);
    try {
      await api.post("/vouchers", payload);
      toast.success("Voucher submitted for approval.");
      reset();
    } catch (error) { toast.error(errorMessage(error, "Could not submit the voucher.")); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col gap-3 bg-[#f7f8f7] p-3 lg:h-[calc(100dvh-10rem)]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <Link href={meta.href} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700"><ArrowLeft className="h-3 w-3" />All vouchers</Link>
          <h1 className="text-xl font-semibold text-slate-900">Create {meta.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setDetailsOpen(true)}><Settings2 className="mr-1 h-4 w-4" />More details</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => { if (window.confirm("Clear this voucher and start again?")) reset(); }}><RotateCcw className="mr-1 h-4 w-4" />Reset</Button>
          <Button type="submit" size="sm" disabled={saving || loading || Boolean(loadError)}><Save className="mr-1 h-4 w-4" />{saving ? "Submitting…" : "Submit voucher"}</Button>
        </div>
      </header>
      {loadError && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><span>{loadError}</span><Button type="button" variant="outline" size="sm" onClick={() => setReload((value) => value + 1)}>Retry</Button></div>}
      <section aria-label="Voucher details" className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs font-medium text-slate-600">Voucher no.<Input value={number} onChange={(event) => setNumber(event.target.value)} className="h-9 font-mono" /></label>
          <label className="space-y-1 text-xs font-medium text-slate-600">Date<Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-9" /></label>
          {isJournal ? <label className="space-y-1 text-xs font-medium text-slate-600">Journal type<select value={journalTypeId} onChange={(event) => setJournalTypeId(event.target.value)} className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm font-normal"><option value="">Select type (optional)</option>{journalTypes.map((option) => <option key={option._id} value={option._id}>{option.name}</option>)}</select></label> : hasSettlement ? <div className="space-y-1 text-xs font-medium text-slate-600"><span>{isPayment ? "Payee" : "Source"}</span><SearchSelect value={partyId} options={parties.map((item) => ({ value: item._id, label: item.name }))} onChange={(value) => { setPartyId(value); clearSupplier(); setSupplierQuery(""); setSupplierError(""); }} placeholder={isPayment ? "Select payee" : "Select source"} label={isPayment ? "Payee" : "Source"} /></div> : null}
          {hasSettlement && <label className="space-y-1 text-xs font-medium text-slate-600">Mode<select value={modeId} onChange={(event) => setModeId(event.target.value)} className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm font-normal"><option value="">Select mode</option>{modes.map((option) => <option key={option._id} value={option._id}>{option.name}{option.requiresReference ? " · reference required" : ""}</option>)}</select></label>}
          {hasSettlement && <div className="space-y-1 text-xs font-medium text-slate-600"><span>{settlementRole} account</span><SearchSelect value={settlementId} options={settlementOptions} onChange={setSettlementId} placeholder={`Select ${settlementRole.toLowerCase()}`} label={`${settlementRole} account`} /></div>}
          <label className="space-y-1 text-xs font-medium text-slate-600">Reference{selectedMode?.requiresReference ? " *" : ""}<Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Optional reference" className="h-9 font-normal" /></label>
          <label className="space-y-1 text-xs font-medium text-slate-600">Transaction category<select value={category} onChange={(event) => setCategory(event.target.value)} className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm font-normal">{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label className="space-y-1 text-xs font-medium text-slate-600">Narration<Input value={narration} onChange={(event) => setNarration(event.target.value)} placeholder="Purpose of voucher" className="h-9 font-normal" /></label>
        </div>
        {supplierParty && <button type="button" onClick={() => setDetailsOpen(true)} className="mt-2 text-xs font-medium text-emerald-700 hover:underline">{supplier ? `Supplier: ${supplier.supplierName || supplier.ownerName} · ` : ""}Choose supplier and work order</button>}
        {hasSettlement && <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs">
          <span className="text-slate-500">Approved balance through selected date <strong className="ml-1 text-slate-800">{balanceLoading ? "Loading…" : balance === null ? "—" : `৳ ${money(balance)}`}</strong></span>
          <span className="text-slate-500">Projected after this {isPayment ? "payment" : "receipt"} <strong className="ml-1 text-slate-800">{balance === null ? "—" : `৳ ${money(balance + (isPayment ? -amount : amount))}`}</strong></span>
          {balanceError && <span role="alert" className="text-red-700">{balanceError}</span>}
        </div>}
      </section>
      <section aria-label="Voucher entries" className="flex min-h-[12rem] flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2"><div><h2 className="text-sm font-semibold text-slate-800">{isContra ? "Transfer entries" : isJournal ? "Journal entries" : isPayment ? "Accounts to debit" : "Accounts to credit"}</h2><p className="text-xs text-slate-500">Search accounts configured in Voucher Admin.</p></div><Button type="button" size="sm" variant="outline" onClick={() => setEntries((current) => [...current, emptyEntry(`line-${++sequence.current}`)])}><Plus className="mr-1 h-4 w-4" />Add line</Button></div>
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs text-slate-500"><tr><th className="w-8 px-3 py-2">#</th><th className="min-w-52 px-2 py-2">{isContra ? "From account" : "Account head"}</th>{isContra && <th className="min-w-52 px-2 py-2">To account</th>}<th className="min-w-36 px-2 py-2">Line narration</th>{isJournal ? <><th className="w-32 px-2 py-2">Debit (৳)</th><th className="w-32 px-2 py-2">Credit (৳)</th></> : <th className="w-36 px-2 py-2">Amount (৳)</th>}<th className="w-10" /></tr></thead>
            <tbody>{entries.map((entry, index) => <tr key={entry.id} className="border-t border-slate-100"><td className="px-3 py-1 text-xs text-slate-400">{index + 1}</td><td className="px-2 py-1"><SearchSelect value={entry.accountId} options={options} onChange={(accountId) => { if (index === 0) autoSupplierAccount.current = ""; updateEntry(entry.id, { accountId }); }} placeholder="Search account" label={`Account for line ${index + 1}`} /></td>{isContra && <td className="px-2 py-1"><SearchSelect value={entry.toAccountId} options={options} onChange={(toAccountId) => updateEntry(entry.id, { toAccountId })} placeholder="Search account" label={`Destination for line ${index + 1}`} /></td>}<td className="px-2 py-1"><Input aria-label={`Narration for line ${index + 1}`} value={entry.narration} onChange={(event) => updateEntry(entry.id, { narration: event.target.value })} placeholder="Optional" className="h-9" /></td>{isJournal ? <><td className="px-2 py-1"><Input aria-label={`Debit for line ${index + 1}`} type="number" min="0" step="0.01" value={entry.debit || ""} onChange={(event) => updateEntry(entry.id, { debit: Number(event.target.value) })} className="h-9 text-right" /></td><td className="px-2 py-1"><Input aria-label={`Credit for line ${index + 1}`} type="number" min="0" step="0.01" value={entry.credit || ""} onChange={(event) => updateEntry(entry.id, { credit: Number(event.target.value) })} className="h-9 text-right" /></td></> : <td className="px-2 py-1"><Input aria-label={`Amount for line ${index + 1}`} type="number" min="0" step="0.01" value={entry.amount || ""} onChange={(event) => updateEntry(entry.id, { amount: Number(event.target.value) })} className="h-9 text-right" /></td>}<td className="px-1"><Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${index + 1}`} disabled={entries.length === 1} onClick={() => setEntries((current) => current.filter((item) => item.id !== entry.id))}><Trash2 className="h-4 w-4 text-slate-400" /></Button></td></tr>)}</tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 text-sm"><span className="text-xs text-slate-500">Submitted vouchers remain pending until approved.</span><div className="flex gap-4 font-semibold tabular-nums text-slate-800">{isJournal ? <><span>Debit ৳ {money(debit)}</span><span>Credit ৳ {money(credit)}</span><span className={Math.abs(debit - credit) < 0.005 && debit > 0 ? "text-emerald-700" : "text-amber-700"}>{Math.abs(debit - credit) < 0.005 && debit > 0 ? "Balanced" : "Not balanced"}</span></> : <span>Total ৳ {money(amount)}</span>}</div></div>
      </section>
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Additional voucher details</DialogTitle><DialogDescription>Optional information for reporting and supplier payments.</DialogDescription></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs text-slate-600">Department<Input value={department} onChange={(event) => setDepartment(event.target.value)} /></label>
            <label className="space-y-1 text-xs text-slate-600">Branch<Input value={branch} onChange={(event) => setBranch(event.target.value)} /></label>
            <label className="space-y-1 text-xs text-slate-600">Project<Input value={project} onChange={(event) => setProject(event.target.value)} /></label>
            <label className="space-y-1 text-xs text-slate-600">Document reference<Input value={documentReference} onChange={(event) => setDocumentReference(event.target.value)} placeholder="PO / invoice / GR" /></label>
          </div>
          {supplierParty && <div className="space-y-3 rounded-lg border border-slate-200 p-3">
            <label className="block space-y-1 text-xs font-medium text-slate-600">Search supplier<Input value={supplierQuery} onChange={(event) => { setSupplierQuery(event.target.value); clearSupplier(); }} placeholder="Type at least two characters" /></label>
            {supplierOptions.length > 0 && <div className="max-h-32 overflow-auto rounded border">{supplierOptions.map((item) => <button type="button" key={item._id} onClick={() => chooseSupplier(item)} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50">{item.supplierName || item.ownerName || item._id}</button>)}</div>}
            {supplier && <><p className="text-xs text-slate-600">Selected: <strong>{supplier.supplierName || supplier.ownerName}</strong></p><label className="block space-y-1 text-xs font-medium text-slate-600">Work order (optional)<select value={workOrderId} onChange={(event) => setWorkOrderId(event.target.value)} className="h-9 w-full rounded-md border bg-white px-3 text-sm"><option value="">No work order</option>{workOrders.map((order) => <option key={order._id} value={order._id}>{order.workOrderNo || order._id}{order.status ? ` · ${order.status}` : ""}</option>)}</select></label>{!supplierVoucherAccount && <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600"><span>This supplier has no available voucher account for this type.</span><Button type="button" variant="outline" size="sm" disabled={settingUpSupplier} onClick={() => void setupSupplier()}>{settingUpSupplier ? "Setting up…" : "Set up supplier ledger"}</Button><Link className="text-emerald-700 underline" href="/accounts/vouchers/admin">Voucher Admin</Link></div>}</>}
            {supplierError && <p role="alert" className="text-xs text-red-700">{supplierError}</p>}
          </div>}
          <div className="flex justify-end"><Button type="button" onClick={() => setDetailsOpen(false)}>Done</Button></div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
