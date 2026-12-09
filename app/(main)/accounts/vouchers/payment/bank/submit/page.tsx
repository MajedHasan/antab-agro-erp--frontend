// app/accounts/vouchers/payment/bank/submit/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Download,
  PlusCircle,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Banknote,
  Building2,
  Calendar,
  FileText,
  MapPin,
  Tag,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import { buildBankPaymentLines } from "@/components/accounts/vouchers/bankPaymentLines";

type VoucherAccount = {
  _id: string;
  name?: string;
  accountId?: string | { _id: string; name?: string; code?: string };
  role?: string;
  allowedVoucherTypes?: string[];
  isActive?: boolean;
};
type MasterOption = { _id: string; name: string; isActive?: boolean; requiresReference?: boolean };

type PaymentLine = {
  id: string;
  voucherAccountId: string | null;
  narration: string;
  amount: number;
};

const formatTaka = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

function uid(prefix = "") {
  return prefix + Math.random().toString(36).slice(2, 9);
}

function genVoucherNo(prefix = "BP") {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${d.getFullYear()}${mm}-${rnd}`;
}

const CATEGORY_OPTIONS = [
  { value: "Purchase", label: "Purchase", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { value: "Sales", label: "Sales", color: "bg-blue-100 text-blue-700 border-blue-200" },
  { value: "Production", label: "Production", color: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "Journal", label: "Journal", color: "bg-indigo-100 text-indigo-700 border-indigo-200" },
  { value: "Contra", label: "Contra", color: "bg-rose-100 text-rose-700 border-rose-200" },
];

export default function BankPaymentVoucherPage() {
  const [voucherNo, setVoucherNo] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [narration, setNarration] = useState("");
  const [transactionCategory, setTransactionCategory] = useState("Purchase");
  const [department, setDepartment] = useState("");
  const [branch, setBranch] = useState("");
  const [project, setProject] = useState("");
  const [documentReference, setDocumentReference] = useState("");

  const [sourceId, setSourceId] = useState("");
  const [modeId, setModeId] = useState("");
  const [selectedBankVaId, setSelectedBankVaId] = useState("");
  const [lines, setLines] = useState<PaymentLine[]>([
    { id: uid("ln_"), voucherAccountId: null, narration: "", amount: 0 },
  ]);

  const [voucherAccounts, setVoucherAccounts] = useState<VoucherAccount[]>([]);
  const [paymentModes, setPaymentModes] = useState<MasterOption[]>([]);
  const [parties, setParties] = useState<MasterOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setVoucherNo(genVoucherNo("BP"));
    setDate(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setLoadError("");
      try {
        const [vasRes, modesRes, partiesRes] = await Promise.all([
          api.get("/voucher-accounts", { params: { allowedVoucherTypes: "BankPayment", limit: 10000 } }),
          api.get("/payment-modes", { params: { voucherTypes: "BankPayment", limit: 10000 } }),
          api.get("/voucher-parties", { params: { voucherTypes: "BankPayment", limit: 10000 } }),
        ]);
        if (!mounted) return;
        if (!Array.isArray(vasRes.data?.data) || !Array.isArray(modesRes.data?.data) || !Array.isArray(partiesRes.data?.data)) {
          throw new Error("Voucher setup returned an unexpected response");
        }
        if ([vasRes, modesRes, partiesRes].some((response) => response.data.total > response.data.data.length)) {
          throw new Error("Too many voucher setup records to load. Contact your administrator.");
        }
        if ([vasRes, modesRes, partiesRes].some((response) => response.data.data.some(
          (item: { _id?: unknown }) => typeof item._id !== "string" || !item._id,
        ))) {
          throw new Error("Voucher setup contains a record without an ID. Contact your administrator.");
        }
        setVoucherAccounts(vasRes.data.data.filter((item: VoucherAccount) => item.isActive !== false));
        setPaymentModes(modesRes.data.data.filter((item: MasterOption) => item.isActive !== false));
        setParties(partiesRes.data.data.filter((item: MasterOption) => item.isActive !== false));
      } catch (err) {
        if (mounted) {
          console.error(err);
          const message = err instanceof Error ? err.message : "Failed to load voucher accounts, payees or payment modes";
          setLoadError(message);
          toast.error(message);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [loadAttempt]);

  const addLine = () => {
    setLines([
      ...lines,
      { id: uid("ln_"), voucherAccountId: null, narration: "", amount: 0 },
    ]);
  };

  const removeLine = (id: string) => {
    setLines(lines.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, field: string, value: any) => {
    setLines(lines.map((l) => (l.id === id ? { ...l, [field]: value } : l)));
  };

  const getAccountName = (id: string | null) => {
    if (!id) return "";
    const acc = voucherAccounts.find((a) => a._id === id || a.accountId === id);
    if (!acc) return "";
    if (typeof acc.accountId === "object" && acc.accountId) return acc.accountId.name || acc.name || "";
    return acc.name || "";
  };

  const totalAmount = lines.reduce((s, l) => s + Number(l.amount), 0);
  const banks = voucherAccounts.filter((account) => account.role === "Bank");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBankVaId) return toast.error("Select a Bank account.");
    if (!modeId) return toast.error("Select a payment mode.");
    if (paymentModes.find((mode) => mode._id === modeId)?.requiresReference && !reference.trim()) {
      return toast.error("Enter a reference for the selected payment mode.");
    }
    if (!voucherNo.trim() || !date) return toast.error("Enter a voucher number and date.");
    if (!banks.some((account) => account._id === selectedBankVaId)) return toast.error("Choose an available bank account.");
    let payloadLines;
    try {
      payloadLines = buildBankPaymentLines(voucherAccounts, selectedBankVaId, lines);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not prepare voucher entries.");
      return;
    }
    const payload = {
      voucherNo,
      date,
      reference: reference || undefined,
      narration: narration || undefined,
      transactionCategory,
      department: department || undefined,
      branch: branch || undefined,
      project: project || undefined,
      documentReference: documentReference || undefined,
      source: sourceId || undefined,
      sourceModel: sourceId ? "VoucherParty" : undefined,
      mode: modeId,
      lines: payloadLines,
      status: "Pending",
      bankVaId: selectedBankVaId,
      type: "BankPayment",
    };
    try {
      setSaving(true);
      await api.post("/vouchers", payload);
      toast.success("Bank payment voucher submitted for approval");
      setVoucherNo(genVoucherNo("BP"));
      setDate(new Date().toISOString().slice(0, 10));
      setReference("");
      setNarration("");
      setTransactionCategory("Purchase");
      setDepartment("");
      setBranch("");
      setProject("");
      setDocumentReference("");
      setSourceId("");
      setModeId("");
      setSelectedBankVaId("");
      setLines([
        { id: uid("ln_"), voucherAccountId: null, narration: "", amount: 0 },
      ]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to submit voucher");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#f7f8f7] px-3 py-3 sm:px-4">
      <div className="mx-auto max-w-7xl space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <Link href="/accounts/vouchers/payment/bank" className="text-xs font-medium text-emerald-700 hover:underline">Bank payment vouchers</Link>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">New bank payment</h1>
            </div>
          </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={() => {
                    setVoucherNo(genVoucherNo("BP"));
                    setDate(new Date().toISOString().slice(0, 10));
                    setReference("");
                    setNarration("");
                    setTransactionCategory("Purchase");
                    setDepartment("");
                    setBranch("");
                    setProject("");
                    setDocumentReference("");
                    setSourceId("");
                    setModeId("");
                    setSelectedBankVaId("");
                    setLines([
                      { id: uid("ln_"), voucherAccountId: null, narration: "", amount: 0 },
                    ]);
                  }}
                  variant="outline"
                >
                  <Download className="w-4 h-4" /> Reset All
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={saving || loading || Boolean(loadError)}
                  className="bg-emerald-700 text-white hover:bg-emerald-800"
                >
                  {saving ? (
                    <CheckCircle2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Submit Voucher</span>
                </Button>
              </div>
        </header>

        {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          <span>Voucher setup could not be loaded: {loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Retry</Button>
        </div>}

        <div className="grid gap-3 xl:grid-cols-2">
          {/* Voucher Details Card */}
          <Card className="gap-0 overflow-hidden border border-slate-200 bg-white py-0 shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-700" />
                <span className="font-semibold text-slate-800 text-sm">1. Voucher details</span>
              </div>
            </div>
            <div className="p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Voucher Date</Label>
                  </div>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm"
                  />
                </div>
                <div className="relative flex flex-col">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Tag className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Voucher No</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={voucherNo}
                      onChange={(e) => setVoucherNo(e.target.value)}
                      className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm font-mono font-semibold text-slate-900"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setVoucherNo(genVoucherNo("BP"))}
                      className="text-gray-400 hover:text-rose-600"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Tag className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Reference</Label>
                  </div>
                  <Input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Optional reference number"
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                  />
                </div>
                <div className="relative flex flex-col">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Tag className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Transaction Category</Label>
                  </div>
                  <Select
                    value={transactionCategory}
                    onValueChange={setTransactionCategory}
                  >
                    <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((c) => (
                        <SelectItem key={c.value} value={c.value} className={c.color}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <details className="mt-2 rounded-lg border border-slate-200 bg-slate-50">
                <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-700">Additional details (optional)</summary>
                <div className="grid gap-2 border-t border-slate-200 p-3 sm:grid-cols-2">
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Building2 className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Department</Label>
                  </div>
                  <Input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Department name"
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                  />
                </div>
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <MapPin className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Branch</Label>
                  </div>
                  <Input
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Branch name"
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                  />
                </div>
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Tag className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Project</Label>
                  </div>
                  <Input
                    value={project}
                    onChange={(e) => setProject(e.target.value)}
                    placeholder="Project name"
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                  />
                </div>
                <div className="relative flex flex-col lg:flex-row lg:items-end gap-4 lg:gap-0">
                  <div className="relative">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <FileText className="w-3 h-3 text-gray-400" />
                      <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Document Reference</Label>
                    </div>
                    <Input
                      value={documentReference}
                      onChange={(e) => setDocumentReference(e.target.value)}
                      placeholder="PO / Invoice / GR No"
                      className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                    />
                  </div>
                </div>
                <div className="relative flex flex-col lg:flex-row lg:items-end gap-4 lg:gap-0">
                  <div className="relative">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <FileText className="w-3 h-3 text-gray-400" />
                      <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Narration</Label>
                    </div>
                    <Textarea
                      value={narration}
                      onChange={(e) => setNarration(e.target.value)}
                      placeholder="Describe this payment..."
                      rows={2}
                      className="w-full rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                    />
                  </div>
                </div>
              </div>
              </details>
            </div>
        </Card>

        {/* Payment Details Section */}
        <Card className="gap-0 overflow-hidden border border-slate-200 bg-white py-0 shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
            <div className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-emerald-700" />
              <span className="font-semibold text-slate-800 text-sm">2. Payment details</span>
            </div>
          </div>
          <div className="p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="relative">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Payee / Source</Label>
                </div>
                <Select
                  value={sourceId}
                  onValueChange={(v: any) => setSourceId(v || "")}
                >
                  <SelectTrigger className="h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900">
                    <SelectValue placeholder="Select payee" />
                  </SelectTrigger>
                  <SelectContent>
                    {parties.map((party) => <SelectItem key={party._id} value={party._id}>{party.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="relative">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Tag className="w-3 h-3 text-gray-400" />
                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Mode</Label>
                </div>
                <Select
                  value={modeId}
                  onValueChange={(v: any) => setModeId(v || "")}
                >
                  <SelectTrigger className="h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900">
                    <SelectValue placeholder="Select mode" />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentModes.map((mode) => <SelectItem key={mode._id} value={mode._id}>{mode.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="relative">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Building2 className="w-4 h-4 text-gray-400" />
                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Bank Account</Label>
                </div>
                <Select
                  value={selectedBankVaId}
                  onValueChange={(v: any) => setSelectedBankVaId(v || "")}
                >
                  <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900">
                    <SelectValue placeholder="Select bank account" />
                  </SelectTrigger>
                  <SelectContent>
                    {banks.map((bank) => <SelectItem key={bank._id} value={bank._id}>{getAccountName(bank._id)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </Card>
        </div>

        {/* Debit Lines Section */}
        <Card className="gap-0 overflow-hidden border border-slate-200 bg-white py-0 shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
            <div className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-emerald-700" />
              <span className="font-semibold text-slate-800 text-sm">3. Accounts to debit</span>
            </div>
          </div>
          <div className="p-3">
            <div className="max-h-[min(34vh,300px)] overflow-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-2 py-2 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">Account (Debit)</th>
                    <th className="px-2 py-2 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">Narration</th>
                    <th className="px-2 py-2 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-right">Amount (৳)</th>
                    <th className="px-2 py-2 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-right w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={line.id} className="border-b border-slate-50 hover:bg-rose-50/50 transition-colors group">
                      <td className="px-2 py-1">
                        <Select
                          value={line.voucherAccountId || ""}
                          onValueChange={(v: any) => updateLine(line.id, "voucherAccountId", v || null)}
                        >
                          <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900">
                            <SelectValue placeholder="Select account" />
                          </SelectTrigger>
                          <SelectContent>
                            {voucherAccounts.map((acc) => (
                              <SelectItem key={acc._id} value={acc._id}>
                                {getAccountName(acc._id)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-2 py-1">
                        <Input
                          value={line.narration || ""}
                          onChange={(e) => updateLine(line.id, "narration", e.target.value)}
                          placeholder="Line narration..."
                          className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-slate-900"
                        />
                      </td>
                      <td className="px-2 py-1 text-right">
                        <Input
                          type="number"
                          value={line.amount || 0}
                          onChange={(e) => updateLine(line.id, "amount", Number(e.target.value) || 0)}
                          className="w-full h-10 rounded-lg border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm text-right font-medium text-slate-900"
                        />
                      </td>
                      <td className="px-2 py-1 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLine(line.id)}
                          className="text-gray-400 hover:text-rose-600 hover:bg-rose-50"
                          disabled={lines.length === 1}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <Button
                variant="outline"
                onClick={addLine}
                className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-lg transition-colors"
              >
                <PlusCircle className="w-3 h-3" /> Add Line
              </Button>
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-500">Total payment</span>
                <p className="font-semibold tabular-nums text-emerald-800">৳ {formatTaka(totalAmount)}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}