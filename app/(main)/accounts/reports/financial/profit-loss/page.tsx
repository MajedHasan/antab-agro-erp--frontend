"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Download, RefreshCw, Settings2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ProfitLossEntry = {
  accountId: string;
  code: string;
  name: string;
  lineCode?: string;
  amount: number;
  compareAmount?: number;
};
type ProfitLossData = Record<string, ProfitLossEntry[]>;
type NoteReference = { noteNo: string; title: string };

const SECTIONS = [
  ["revenue", "Revenue"],
  ["costOfSales", "Cost of sales"],
  ["selling", "Selling & distribution expenses"],
  ["admin", "Administrative expenses"],
  ["nonOperating", "Other income"],
  ["financeCost", "Finance costs"],
  ["tax", "Income tax"],
] as const;

const startOfYear = (date: Date) => `${date.getFullYear()}-01-01`;
const localDateValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const priorYearDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const priorYear = year - 1;
  const clampedDay = Math.min(day, new Date(Date.UTC(priorYear, month, 0)).getUTCDate());
  return `${priorYear}-${String(month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
};
const currency = (amount: number) => {
  const formatted = new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount || 0));
  return amount < -0.005 ? `(৳ ${formatted})` : `৳ ${formatted}`;
};
const sum = (rows?: ProfitLossEntry[]) =>
  (rows || []).reduce((total, row) => total + (Number(row.amount) || 0), 0);

function calculateTotals(data: ProfitLossData) {
  const revenue = sum(data.revenue);
  const costOfSales = sum(data.costOfSales);
  const grossProfit = revenue - costOfSales;
  const selling = sum(data.selling);
  const admin = sum(data.admin);
  const operatingProfit = grossProfit - selling - admin;
  const otherIncome = sum(data.nonOperating);
  const financeCosts = sum(data.financeCost);
  const profitBeforeTax = operatingProfit + otherIncome - financeCosts;
  const tax = sum(data.tax);
  return {
    revenue,
    costOfSales,
    grossProfit,
    selling,
    admin,
    operatingProfit,
    otherIncome,
    financeCosts,
    profitBeforeTax,
    tax,
    netProfit: profitBeforeTax - tax,
  };
}

export default function StatementOfProfitLossPage() {
  const today = new Date();
  const [from, setFrom] = useState(startOfYear(today));
  const [to, setTo] = useState(localDateValue(today));
  const [compare, setCompare] = useState(true);
  const [data, setData] = useState<ProfitLossData | null>(null);
  const [compareData, setCompareData] = useState<ProfitLossData | null>(null);
  const [noteReferences, setNoteReferences] = useState<Record<string, NoteReference[]>>({});
  const [unmapped, setUnmapped] = useState<{ code: string; name: string; amount: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    if (!from || !to || from > to) {
      setError("Choose a valid reporting period.");
      setData(null);
      setCompareData(null);
      setNoteReferences({});
      setUnmapped([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { from, to };
      if (compare) {
        params.compareFrom = priorYearDate(from);
        params.compareTo = priorYearDate(to);
      }
      const response = await api.get(
        "/reports/profit-loss/statement-of-profit-loss",
        { params },
      );
      const result = response.data;
      if (!result?.current || !result?.totals) {
        throw new Error("The report service returned an invalid response.");
      }
      setData(result.current);
      setCompareData(compare ? result.compare || null : null);
      setNoteReferences(result.notes || {});
      setUnmapped(Array.isArray(result.unmapped) ? result.unmapped : []);
    } catch (requestError: any) {
      setData(null);
      setCompareData(null);
      setNoteReferences({});
      setUnmapped([]);
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Could not load Profit & Loss.",
      );
      toast.error(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Could not load Profit & Loss.",
      );
    } finally {
      setLoading(false);
    }
  }, [from, to, compare]);

  useEffect(() => {
    void fetchReport();
  }, [fetchReport]);

  const totals = useMemo(() => (data ? calculateTotals(data) : null), [data]);
  const comparativeTotals = useMemo(
    () => (compareData ? calculateTotals(compareData) : null),
    [compareData],
  );

  const exportCsv = () => {
    if (!data || !totals) return;
    const rows: string[][] = [["Section", "Account / line", "Current", "Comparative", "Notes"]];
    for (const [key, title] of SECTIONS) {
      for (const entry of data[key] || []) {
        const comparative = compareData?.[key]?.find(
          (item) => item.accountId === entry.accountId,
        );
        rows.push([
          title,
          `${entry.code} ${entry.name}`.trim(),
          String(entry.amount),
          compare && comparative ? String(comparative.amount) : "",
          (noteReferences[entry.lineCode || ""] || []).map((note) => note.noteNo).join("; "),
        ]);
      }
    }
    const csv = rows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `profit-loss_${from}_to_${to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const totalRows = [
    ["Total revenue", totals?.revenue, comparativeTotals?.revenue],
    ["Cost of sales", totals?.costOfSales, comparativeTotals?.costOfSales],
    ["Gross profit", totals?.grossProfit, comparativeTotals?.grossProfit],
    ["Selling & distribution", totals?.selling, comparativeTotals?.selling],
    ["Administrative expenses", totals?.admin, comparativeTotals?.admin],
    ["Profit from operations", totals?.operatingProfit, comparativeTotals?.operatingProfit],
    ["Other income", totals?.otherIncome, comparativeTotals?.otherIncome],
    ["Finance costs", totals?.financeCosts, comparativeTotals?.financeCosts],
    ["Profit before tax", totals?.profitBeforeTax, comparativeTotals?.profitBeforeTax],
    ["Income tax", totals?.tax, comparativeTotals?.tax],
    ["Profit / (loss) for the period", totals?.netProfit, comparativeTotals?.netProfit],
  ] as const;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl space-y-3 p-3 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
          <div>
            <h1 className="text-lg font-semibold">Statement of Profit or Loss</h1>
            <p className="text-xs text-muted-foreground">Approved voucher activity · BDT · BFRS-aligned presentation</p>
          </div>
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/accounts/reports/financial/report-mapping"><Settings2 className="mr-1.5 h-4 w-4" />Mapping</Link>
            </Button>
            <Button size="sm" variant="outline" onClick={exportCsv} disabled={!data}>
              <Download className="mr-1.5 h-4 w-4" />CSV
            </Button>
            <Button size="icon" variant="outline" onClick={fetchReport} disabled={loading} aria-label="Refresh report">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-end gap-3 p-3">
            <label className="space-y-1 text-xs">
              <span className="block text-muted-foreground">From</span>
              <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="space-y-1 text-xs">
              <span className="block text-muted-foreground">To</span>
              <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
            <label className="flex h-10 items-center gap-2 rounded-md border bg-white px-3 text-sm">
              <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} />
              Compare prior-year period
            </label>
            <div className="ml-auto text-xs text-muted-foreground">{from} — {to}</div>
          </CardContent>
        </Card>

        {unmapped.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{unmapped.length} revenue/expense account(s) with activity are not mapped. The displayed totals are incomplete.</span>
          </div>
        )}

        <Card className="overflow-hidden">
          <CardContent className="p-0">
            {loading ? (
              <div className="p-12 text-center text-sm text-muted-foreground">Calculating report from approved voucher lines…</div>
            ) : error ? (
              <div className="p-12 text-center text-sm text-rose-700">{error}</div>
            ) : !data || !totals ? (
              <div className="p-12 text-center text-sm text-muted-foreground">No report data for this period.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left">Particulars</th>
                      <th className="px-4 py-3 text-right">Current period</th>
                      {compare && <th className="px-4 py-3 text-right">Comparative period</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {SECTIONS.map(([key, title]) => (
                      <FragmentSection
                        key={key}
                        section={key}
                        title={title}
                        entries={data[key] || []}
                        compareEntries={compareData?.[key] || []}
                        noteReferences={noteReferences}
                        compare={compare}
                      />
                    ))}
                    {totalRows.map(([label, amount, comparative], index) => (
                      <tr key={label} className={index === totalRows.length - 1 ? "border-t-2 border-slate-900 bg-emerald-50 font-bold" : "border-t bg-slate-50 font-semibold"}>
                        <td className="px-4 py-2.5">{label}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{currency(amount || 0)}</td>
                        {compare && <td className="px-4 py-2.5 text-right tabular-nums">{currency(comparative || 0)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function FragmentSection({
  section,
  title,
  entries,
  compareEntries,
  noteReferences,
  compare,
}: {
  section: string;
  title: string;
  entries: ProfitLossEntry[];
  compareEntries: ProfitLossEntry[];
  noteReferences: Record<string, NoteReference[]>;
  compare: boolean;
}) {
  const total = sum(entries);
  const comparisonTotal = sum(compareEntries);
  const valuesByAccount = new Map(compareEntries.map((entry) => [entry.accountId, entry.amount]));
  return (
    <>
      <tr className="border-t bg-slate-100 font-semibold">
        <td className="px-4 py-2">{title}</td>
        <td className="px-4 py-2 text-right tabular-nums">{currency(total)}</td>
        {compare && <td className="px-4 py-2 text-right tabular-nums">{currency(comparisonTotal)}</td>}
      </tr>
      {entries.map((entry) => (
        <tr key={`${section}:${entry.accountId}`} className="border-t border-slate-100">
          <td className="px-4 py-2 pl-8 text-slate-700">
            {entry.code} · {entry.name}
            {(noteReferences[entry.lineCode || ""] || []).map((note) => (
              <span key={note.noteNo} className="ml-1.5 whitespace-nowrap text-[10px] font-medium text-emerald-700">({note.noteNo})</span>
            ))}
          </td>
          <td className="px-4 py-2 text-right tabular-nums">{currency(entry.amount)}</td>
          {compare && <td className="px-4 py-2 text-right tabular-nums">{currency(valuesByAccount.get(entry.accountId) || 0)}</td>}
        </tr>
      ))}
    </>
  );
}
