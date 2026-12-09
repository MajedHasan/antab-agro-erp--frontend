// app/accounts/vouchers/payment/cash/submit/page.tsx
"use client";

import React, { useEffect, useState } from "react";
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

type VoucherAccount = {
  _id: string;
  name?: string;
  accountId?: string | { _id: string; name?: string; code?: string };
  role?: string;
  allowedVoucherTypes?: string[];
  isActive?: boolean;
};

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

function genVoucherNo(prefix = "CP") {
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

export default function CashPaymentVoucherPage() {
  const [voucherNo, setVoucherNo] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [narration, setNarration] = useState("");
  const [transactionCategory, setTransactionCategory] = useState<any>("Purchase");
  const [department, setDepartment] = useState("");
  const [branch, setBranch] = useState("");
  const [project, setProject] = useState("");
  const [documentReference, setDocumentReference] = useState("");

  const [sourceId, setSourceId] = useState("");
  const [modeId, setModeId] = useState("");
  const [selectedCashVaId, setSelectedCashVaId] = useState("");

  const [lines, setLines] = useState<PaymentLine[]>([
    { id: uid("ln_"), voucherAccountId: null, narration: "", amount: 0 },
  ]);

  const [journalTypes, setJournalTypes] = useState<any[]>([]);
  const [voucherAccounts, setVoucherAccounts] = useState<VoucherAccount[]>([]);
  const [paymentModes, setPaymentModes] = useState<any[]>([]);
  const [cashAccounts, setCashAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setVoucherNo(genVoucherNo("CP"));
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [typesRes, vasRes, modesRes, cashRes] = await Promise.all([
          api.get("/journal-voucher-types").catch(() => ({ data: { data: [] } })),
          api.get("/voucher-accounts?allowedVoucherTypes=CashPayment").catch(() => ({ data: { data: [] } })),
          api.get("/payment-modes?voucherTypes=CashPayment").catch(() => ({ data: [] })),
          api.get("/cash-accounts").catch(() => ({ data: { data: [] } })),
        ]);
        if (!mounted) return;
        setJournalTypes(typesRes?.data?.data ?? []);
        const vasRaw = vasRes?.data?.data ?? [];
        const vas = vasRaw.map((v: any) => ({
          ...v,
          _id: v._id,
          name: v?.name || (v.accountId && typeof v.accountId === "object" ? v.accountId.name : v._id),
          accountId: v.accountId && typeof v.accountId === "object" ? v.accountId._id : v.accountId,
          allowedVoucherTypes: v.allowedVoucherTypes || v.voucherTypes || [],
          isActive: v.isActive !== false,
        }));
        setVoucherAccounts(vas);
        setPaymentModes(modesRes?.data?.data ?? []);
        setCashAccounts(cashRes?.data?.data ?? []);
        if (cashRes?.data?.data?.length > 0) setSelectedCashVaId(String(cashRes.data.data[0]._id));
      } catch (err) {
        console.error(err);
        toast.error("Failed to load required data");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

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
    if (typeof acc.accountId === "object" && acc.accountId) return acc.accountId.name || "";
    return acc.name || "";
  };

  const totalAmount = lines.reduce((s, l) => s + Number(l.amount), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCashVaId) return toast.error("Select a Cash account.");
    if (!modeId) return toast.error("Select a payment mode.");
    if (!lines.some((l) => l.voucherAccountId && l.amount > 0)) {
      toast.error("Please add at least one debit line with amount.");
      return;
    }
    const payloadLines = lines.map((l) => ({
      voucherAccountId: l.voucherAccountId,
      debit: Number(l.amount) || 0,
      credit: 0,
      narration: l.narration || "",
    }));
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
      source: sourceId ? new URL(sourceId).pathname.split("/").pop() : undefined,
      sourceModel: "Supplier",
      mode: modeId,
      lines: payloadLines,
      status: "Pending",
      cashVaId: selectedCashVaId,
      type: "CashPayment",
    };
    try {
      setSaving(true);
      await api.post("/vouchers", payload);
      toast.success("Cash payment voucher submitted for approval");
      setVoucherNo(genVoucherNo("CP"));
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
      setSelectedCashVaId("");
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
    <div className="min-h-screen bg-slate-50/60 py-8 px-4 sm:px-6 lg:px-8 dark:bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-200">
                  <Banknote className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Create Cash Payment Voucher</h1>
                  <p className="text-sm text-slate-600 mt-0.5">Make cash payments with full dimensional tracking</p>
                </div>
              </div>
              <div className="flex gap-3 w-full justify-end md:w-auto">
                <Button
                  onClick={() => {
                    setVoucherNo(genVoucherNo("CP"));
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
                    setSelectedCashVaId("");
                    setLines([
                      { id: uid("ln_"), voucherAccountId: null, narration: "", amount: 0 },
                    ]);
                  }}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm hover:shadow-md transition-all"
                >
                  <Download className="w-4 h-4" /> Reset All
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl font-medium shadow-xl shadow-orange-200 hover:shadow-orange-300 transition-all bg-gradient-to-r from-orange-600 to-red-600 text-white"
                >
                  {saving ? (
                    <CheckCircle2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Submit Voucher</span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto">
          {/* Voucher Details Card */}
          <Card className="border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="bg-orange-50 border-b border-orange-100 p-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-orange-600" />
                <span className="font-semibold text-rose-900 text-sm">Voucher Details</span>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Voucher Date</Label>
                  </div>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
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
                      className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm font-mono font-semibold text-slate-900"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setVoucherNo(genVoucherNo("CP"))}
                      className="text-gray-400 hover:text-orange-600"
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
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
                  />
                </div>
                <div className="relative flex flex-col">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Tag className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Transaction Category</Label>
                  </div>
                  <Select
                    value={transactionCategory as any}
                    onValueChange={(v: any) => setTransactionCategory(v)}
                  >
                    <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900">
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
                <div className="relative">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Building2 className="w-3 h-3 text-gray-400" />
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider leading-none">Department</Label>
                  </div>
                  <Input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Department name"
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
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
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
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
                    className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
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
                      className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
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
                      placeholder="Describe this cash payment..."
                      rows={3}
                      className="w-full rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>
        </Card>

        {/* Debit Lines Section */}
        <Card className="mt-8 border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="bg-orange-50 border-b border-orange-100 p-4">
            <div className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-orange-600" />
              <span className="font-semibold text-orange-900 text-sm">Debit Entries</span>
            </div>
          </div>
          <div className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">Account (Debit)</th>
                    <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">Narration</th>
                    <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-right">Amount (৳)</th>
                    <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-right w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={line.id} className="border-b border-slate-50 hover:bg-orange-50/50 transition-colors group">
                      <td className="px-4 py-3">
                        <Select
                          value={line.voucherAccountId || ""}
                          onValueChange={(v: any) => updateLine(line.id, "voucherAccountId", v || null)}
                        >
                          <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900">
                            <SelectValue placeholder="Select account" />
                          </SelectTrigger>
                          <SelectContent>
                            {voucherAccounts.map((acc) => (
                              <SelectItem key={String(acc._id || acc.accountId || "") as any} value={String(acc._id || acc.accountId || "") as any}>
                                {getAccountName(acc._id)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          value={line.narration || ""}
                          onChange={(e) => updateLine(line.id, "narration", e.target.value)}
                          placeholder="Line narration..."
                          className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-slate-900"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Input
                          type="number"
                          value={line.amount || 0}
                          onChange={(e) => updateLine(line.id, "amount", Number(e.target.value) || 0)}
                          className="w-full h-10 rounded-lg border-slate-200 focus:border-orange-500 focus:ring-orange-500 text-sm text-right font-medium text-slate-900"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLine(line.id)}
                          className="text-gray-400 hover:text-orange-600 hover:bg-orange-50"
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
            <div className="mt-4 flex items-end gap-2">
              <Button
                variant="outline"
                onClick={addLine}
                className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-orange-600 hover:bg-orange-50 px-3 py-2 rounded-lg transition-colors"
              >
                <PlusCircle className="w-3 h-3" /> Add Line
              </Button>
            </div>
          </div>
        </Card>

        {/* Totals Section */}
        <div className="mt-8 flex justify-end">
          <Card className="p-4 bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between gap-6 w-full max-w-xs">
              <div className="text-right">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Payment</span>
                <p className="font-semibold text-slate-900">{formatTaka(totalAmount)}</p>
              </div>
            </div>
          </Card>
        </div>
        </div>
      </div>
    </div>
  );
}