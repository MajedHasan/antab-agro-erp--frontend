"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Download, Printer, RefreshCw, Settings2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type EquityAccount = {
  accountId: string;
  code: string;
  name: string;
  lineCode: string;
  opening: number;
  movement: number;
  closing: number;
  comparativeOpening?: number;
  comparativeMovement?: number;
  comparativeClosing?: number;
};
type EquitySection = {
  section: string;
  label: string;
  accounts: EquityAccount[];
  opening: number;
  movement: number;
  closing: number;
  comparativeOpening?: number;
  comparativeMovement?: number;
  comparativeClosing?: number;
};
type EquityReport = {
  rows: EquitySection[];
  totals: {
    opening: number;
    movement: number;
    closing: number;
    comparativeOpening?: number;
    comparativeMovement?: number;
    comparativeClosing?: number;
  };
  notes: Record<string, { noteNo: string; title: string }[]>;
  unmapped: { code: string; name: string; opening: number; movement: number; closing: number }[];
};

const startOfYear = (date: Date) => `${date.getFullYear()}-01-01`;
const localDateValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const priorYearDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const priorYear = year - 1;
  const clampedDay = Math.min(day, new Date(Date.UTC(priorYear, month, 0)).getUTCDate());
  return `${priorYear}-${String(month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
};
const money = (amount: number) => {
  const value = new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount || 0));
  return amount < -0.005 ? `(৳ ${value})` : `৳ ${value}`;
};

export default function ChangesInEquityPage() {
  const today = new Date();
  const [from, setFrom] = useState(startOfYear(today));
  const [to, setTo] = useState(localDateValue(today));
  const [compare, setCompare] = useState(true);
  const [report, setReport] = useState<EquityReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!from || !to || from > to) {
      setError("Choose a valid reporting period.");
      setReport(null);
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
      const response = await api.get("/reports/financial/changes-in-equity", { params });
      if (!response.data?.data?.rows || !response.data?.data?.totals) {
        throw new Error("The report service returned an invalid response.");
      }
      setReport(response.data.data);
    } catch (requestError: any) {
      setReport(null);
      const message = requestError?.response?.data?.message || requestError?.message || "Could not load Changes in Equity.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [from, to, compare]);

  useEffect(() => {
    void load();
  }, [load]);

  const reconciles = useMemo(() => {
    if (!report) return false;
    return Math.abs(report.totals.opening + report.totals.movement - report.totals.closing) < 0.01;
  }, [report]);

  const exportCsv = () => {
    if (!report) return;
    const rows: (string | number)[][] = [[
      "Equity line", "Account", "Opening", "Movement", "Closing",
      ...(compare ? ["Comparative opening", "Comparative movement", "Comparative closing"] : []),
    ]];
    for (const section of report.rows) {
      for (const account of section.accounts) {
        rows.push([
          section.label, `${account.code} ${account.name}`.trim(),
          account.opening, account.movement, account.closing,
          ...(compare ? [
            account.comparativeOpening || 0,
            account.comparativeMovement || 0,
            account.comparativeClosing || 0,
          ] : []),
        ]);
      }
    }
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `changes-in-equity_${from}_to_${to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl space-y-3 p-3 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#3aa838]/10 p-2 text-[#2f8a2f]"><TrendingUp className="h-5 w-5" /></div>
            <div>
              <h1 className="text-lg font-semibold">Statement of Changes in Equity</h1>
              <p className="text-xs text-muted-foreground">Opening balance + approved voucher movements = closing balance</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline"><Link href="/accounts/reports/financial/report-mapping"><Settings2 className="mr-1.5 h-4 w-4" />Mapping</Link></Button>
            <Button size="sm" variant="outline" onClick={exportCsv} disabled={!report}><Download className="mr-1.5 h-4 w-4" />CSV</Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="mr-1.5 h-4 w-4" />Print</Button>
            <Button size="icon" variant="outline" onClick={load} disabled={loading} aria-label="Refresh report"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-end gap-3 p-3">
            <label className="space-y-1 text-xs"><span className="block text-muted-foreground">From</span><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
            <label className="space-y-1 text-xs"><span className="block text-muted-foreground">To</span><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
            <label className="flex h-10 items-center gap-2 rounded-md border bg-white px-3 text-sm">
              <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} />
              Compare prior-year period
            </label>
            <span className="ml-auto text-xs text-muted-foreground">{from} — {to}</span>
          </CardContent>
        </Card>

        {report?.unmapped?.length ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{report.unmapped.length} equity account(s) with balances are unmapped. Statement totals are incomplete. <Link className="font-semibold underline" href="/accounts/reports/financial/report-mapping">Review mappings</Link></span>
          </div>
        ) : null}
        {report && !reconciles && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            Equity movement does not reconcile to closing balances. Review the selected date range and account mappings.
          </div>
        )}

        <Card className="overflow-hidden">
          <CardContent className="p-0">
            {loading ? (
              <div className="p-12 text-center text-sm text-muted-foreground">Calculating from approved voucher lines…</div>
            ) : error ? (
              <div className="p-12 text-center text-sm text-rose-700">{error}</div>
            ) : !report ? (
              <div className="p-12 text-center text-sm text-muted-foreground">No report data for this period.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-3 text-left">Equity line / account</th>
                      <th className="px-3 py-3 text-right">Opening</th>
                      <th className="px-3 py-3 text-right">Movement</th>
                      <th className="px-3 py-3 text-right">Closing</th>
                      {compare && <th className="px-3 py-3 text-right">Prior opening</th>}
                      {compare && <th className="px-3 py-3 text-right">Prior movement</th>}
                      {compare && <th className="px-3 py-3 text-right">Prior closing</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((section) => (
                      <Fragment key={section.section}>
                        <tr key={`${section.section}-total`} className="border-t bg-slate-100 font-semibold">
                          <td className="px-3 py-2">{section.label}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{money(section.opening)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{money(section.movement)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{money(section.closing)}</td>
                          {compare && <td className="px-3 py-2 text-right tabular-nums">{money(section.comparativeOpening || 0)}</td>}
                          {compare && <td className="px-3 py-2 text-right tabular-nums">{money(section.comparativeMovement || 0)}</td>}
                          {compare && <td className="px-3 py-2 text-right tabular-nums">{money(section.comparativeClosing || 0)}</td>}
                        </tr>
                        {section.accounts.map((account) => (
                          <tr key={`${section.section}-${account.accountId}`} className="border-t border-slate-100">
                            <td className="px-3 py-2 pl-7 text-slate-700">
                              {account.code} · {account.name}
                              {(report.notes?.[account.lineCode] || []).map((note) => (
                                <span key={note.noteNo} className="ml-1.5 whitespace-nowrap text-[10px] font-medium text-emerald-700">({note.noteNo})</span>
                              ))}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{money(account.opening)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{money(account.movement)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{money(account.closing)}</td>
                            {compare && <td className="px-3 py-2 text-right tabular-nums">{money(account.comparativeOpening || 0)}</td>}
                            {compare && <td className="px-3 py-2 text-right tabular-nums">{money(account.comparativeMovement || 0)}</td>}
                            {compare && <td className="px-3 py-2 text-right tabular-nums">{money(account.comparativeClosing || 0)}</td>}
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                    <tr className="border-t-2 border-slate-900 bg-emerald-50 font-bold">
                      <td className="px-3 py-3">Total equity</td>
                      <td className="px-3 py-3 text-right tabular-nums">{money(report.totals.opening)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{money(report.totals.movement)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{money(report.totals.closing)}</td>
                      {compare && <td className="px-3 py-3 text-right tabular-nums">{money(report.totals.comparativeOpening || 0)}</td>}
                      {compare && <td className="px-3 py-3 text-right tabular-nums">{money(report.totals.comparativeMovement || 0)}</td>}
                      {compare && <td className="px-3 py-3 text-right tabular-nums">{money(report.totals.comparativeClosing || 0)}</td>}
                    </tr>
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
