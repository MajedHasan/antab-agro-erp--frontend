"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Save, Search, Settings2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ReportType = "FINANCIAL_POSITION" | "PROFIT_LOSS" | "CHANGES_IN_EQUITY";
type Mapping = {
  reportType?: ReportType;
  accountId: string;
  section: string;
  lineCode: string;
  lineLabel: string;
  displayOrder: number;
  excluded?: boolean;
};
type Account = {
  _id: string;
  code: string;
  name: string;
  type: string;
  status?: string;
  plGroup?: string;
  reportMappings: Mapping[];
};

const REPORTS: { id: ReportType; label: string }[] = [
  { id: "FINANCIAL_POSITION", label: "Financial Position" },
  { id: "PROFIT_LOSS", label: "Profit & Loss" },
  { id: "CHANGES_IN_EQUITY", label: "Changes in Equity" },
];

const SECTION_LABELS: Record<string, string> = {
  currentAssets: "Current assets",
  nonCurrentAssets: "Non-current assets",
  currentLiabilities: "Current liabilities",
  nonCurrentLiabilities: "Non-current liabilities",
  equity: "Equity",
  revenue: "Revenue",
  costOfSales: "Cost of sales",
  selling: "Selling & distribution",
  admin: "Administrative expenses",
  nonOperating: "Other income",
  financeCost: "Finance costs",
  tax: "Income tax",
  shareCapital: "Share capital",
  retainedEarnings: "Retained earnings",
  reserves: "Other reserves",
  ownerContribution: "Owner contributions",
  dividends: "Dividends",
  otherMovements: "Other movements",
};

function defaultSection(report: ReportType, account: Account) {
  if (report === "FINANCIAL_POSITION") {
    if (account.type === "Asset") return "currentAssets";
    if (account.type === "Liability") return "currentLiabilities";
    if (account.type === "Equity") return "equity";
  }
  if (report === "PROFIT_LOSS") {
    if (account.plGroup && SECTION_LABELS[account.plGroup]) return account.plGroup;
    if (account.type === "Revenue") return "revenue";
    if (account.type === "Expense") return "admin";
  }
  if (report === "CHANGES_IN_EQUITY" && account.type === "Equity") {
    const category = account.name.toLowerCase();
    if (category.includes("capital")) return "shareCapital";
    if (category.includes("retained")) return "retainedEarnings";
    return "reserves";
  }
  return "";
}

function lineCodeFromLabel(section: string, label: string) {
  return `${section}:${label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

export default function FinancialReportMappingPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [report, setReport] = useState<ReportType>("FINANCIAL_POSITION");
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Mapping>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/reports/financial/mappings");
      const rows = response.data?.data?.accounts;
      if (!Array.isArray(rows)) throw new Error("Unexpected account mapping response");
      setAccounts(rows);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Could not load report mappings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reportMappings = useMemo(() => {
    const result: Record<string, Mapping> = {};
    for (const account of accounts) {
      const saved = account.reportMappings?.find((mapping) => mapping.reportType === report);
      if (saved) {
        result[account._id] = {
          accountId: account._id,
          section: saved.section === "unmapped" ? "" : saved.section,
          lineCode: saved.lineCode,
          lineLabel: saved.lineLabel,
          displayOrder: saved.displayOrder || 0,
          excluded: saved.section === "unmapped",
        };
        continue;
      }
      const section = defaultSection(report, account);
      if (section) {
        result[account._id] = {
          accountId: account._id,
          section,
          lineCode: lineCodeFromLabel(section, account.name),
          lineLabel: account.name,
          displayOrder: 0,
        };
      }
    }
    return { ...result, ...drafts };
  }, [accounts, drafts, report]);

  const filteredAccounts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return accounts.filter((account) => {
      const relevant =
        report === "CHANGES_IN_EQUITY"
          ? account.type === "Equity"
          : report === "PROFIT_LOSS"
            ? account.type === "Revenue" || account.type === "Expense"
            : ["Asset", "Liability", "Equity"].includes(account.type);
      return (
        relevant &&
        (!query || `${account.code} ${account.name}`.toLowerCase().includes(query))
      );
    });
  }, [accounts, report, search]);

  const currentSections = useMemo(() => {
    if (report === "FINANCIAL_POSITION") {
      return ["currentAssets", "nonCurrentAssets", "currentLiabilities", "nonCurrentLiabilities", "equity"];
    }
    if (report === "PROFIT_LOSS") {
      return ["revenue", "costOfSales", "selling", "admin", "nonOperating", "financeCost", "tax"];
    }
    return ["shareCapital", "retainedEarnings", "reserves", "ownerContribution", "dividends", "otherMovements"];
  }, [report]);

  const changeMapping = (accountId: string, patch: Partial<Mapping>) => {
    const account = accounts.find((row) => row._id === accountId);
    const current =
      reportMappings[accountId] ||
      ({
        accountId,
        section: "",
        lineCode: "",
        lineLabel: account?.name || "",
        displayOrder: 0,
      } satisfies Mapping);
    setDrafts((previous) => ({
      ...previous,
      [accountId]: { ...current, ...patch },
    }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const mappings = Object.values(reportMappings)
        .filter((mapping) => mapping.section || mapping.excluded)
        .map((mapping) => ({
          ...mapping,
          section: mapping.section || "unmapped",
          lineLabel: mapping.lineLabel.trim(),
          lineCode: mapping.section
            ? lineCodeFromLabel(mapping.section, mapping.lineLabel.trim())
            : "unmapped",
        }));
      await api.put("/reports/financial/mappings", { reportType: report, mappings });
      setDrafts({});
      await load();
      toast.success("Financial report mappings saved");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Could not save mappings");
    } finally {
      setSaving(false);
    }
  };

  const mappedCount = filteredAccounts.filter((account) => reportMappings[account._id]?.section).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl space-y-3 p-3 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#3aa838]/10 p-2 text-[#2f8a2f]"><Settings2 className="h-5 w-5" /></div>
            <div>
              <h1 className="text-lg font-semibold">Financial report mapping</h1>
              <p className="text-xs text-muted-foreground">Classify existing account heads for reports. This does not edit your Chart of Accounts or vouchers.</p>
            </div>
          </div>
          <Button onClick={save} disabled={loading || saving} className="bg-[#3aa838] text-white hover:bg-[#2f8a2f]">
            <Save className="mr-2 h-4 w-4" />{saving ? "Saving..." : "Save mappings"}
          </Button>
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 p-3">
            <div className="flex gap-1">
              {REPORTS.map((item) => (
                <Button
                  key={item.id}
                  variant={report === item.id ? "default" : "outline"}
                  onClick={() => { setReport(item.id); setDrafts({}); }}
                  className={report === item.id ? "bg-[#3aa838] text-white hover:bg-[#2f8a2f]" : ""}
                  size="sm"
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <div className="relative min-w-56 flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input className="pl-9" placeholder="Search account code or name" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <Badge variant="outline">{mappedCount} / {filteredAccounts.length} mapped in view</Badge>
          </CardContent>
        </Card>

        {report === "FINANCIAL_POSITION" && (
          <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Map each balance-sheet account as current or non-current. Suggestions are only defaults; review them before relying on a statement.
          </div>
        )}

        <Card className="overflow-hidden">
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 text-center text-sm text-muted-foreground">Loading account heads…</div>
            ) : filteredAccounts.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">No matching account heads.</div>
            ) : (
              <div className="divide-y">
                {filteredAccounts.map((account) => {
                  const mapping = reportMappings[account._id] || {
                    accountId: account._id,
                    section: "",
                    lineCode: "",
                    lineLabel: account.name,
                    displayOrder: 0,
                  };
                  const suggested = !account.reportMappings?.some((item) => item.reportType === report);
                  return (
                    <div key={account._id} className="grid gap-2 p-3 md:grid-cols-[minmax(0,1.3fr)_minmax(180px,0.8fr)_minmax(220px,1fr)] md:items-center">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{account.name}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">{account.code}</span>
                          <span>·</span><span>{account.type}</span>
                          {suggested && <Badge variant="outline" className="text-[10px]">Suggested</Badge>}
                        </div>
                      </div>
                      <select
                        aria-label={`Report section for ${account.name}`}
                        className="h-9 rounded-md border bg-white px-2 text-sm"
                        value={mapping.section}
                        onChange={(event) => {
                          const section = event.target.value;
                          changeMapping(account._id, {
                            section,
                            lineCode: section ? lineCodeFromLabel(section, SECTION_LABELS[section]) : "",
                            lineLabel: section ? SECTION_LABELS[section] : account.name,
                            excluded: !section,
                          });
                        }}
                      >
                        <option value="">Not mapped</option>
                        {currentSections.map((section) => (
                          <option key={section} value={section}>{SECTION_LABELS[section]}</option>
                        ))}
                      </select>
                      <Input
                        aria-label={`Statement line for ${account.name}`}
                        value={mapping.lineLabel}
                        onChange={(event) => changeMapping(account._id, { lineLabel: event.target.value })}
                        placeholder="Statement line label"
                        disabled={!mapping.section}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
