"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calculator,
  Eye,
  FileSpreadsheet,
  Loader2,
  Plus,
  Pencil,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import AccountMultiSelect, {
  FinancialAccountOption,
} from "@/components/accounts/financial/AccountMultiSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type WorkbookType = "ANNEXURE" | "NOTE" | "REPORT";
type Period = {
  periodId: string;
  label: string;
  start: string;
  end: string;
  isComparative?: boolean;
};
type AmountColumn = { columnId: string; label: string };
type FormulaTerm = {
  rowId: string;
  columnId: string;
  operation: "add" | "less";
};
type CellConfig = {
  columnId: string;
  sourceType: "account" | "workbook" | "formula" | "manual" | "blank";
  accountIds: string[];
  basis: "opening" | "movement" | "closing";
  sourceWorkbookId: string;
  sourceRowId: string;
  sourceColumnId: string;
  formulaTerms: FormulaTerm[];
  manualValues: { periodId: string; amount: number }[];
  reverseSign: boolean;
};
type WorkbookRow = {
  rowId: string;
  label: string;
  kind: "heading" | "normal" | "subtotal" | "total";
  operation: "add" | "less" | "none" | "custom";
  customPrefix?: string;
  cells: CellConfig[];
  values?: Record<string, Record<string, number>>;
  accountBreakdown?: Record<string, AccountBreakdownNode[]>;
};
type AccountBreakdownNode = {
  accountId: string;
  code: string;
  name: string;
  type: string;
  directValues: Record<string, number>;
  values: Record<string, number>;
  children: AccountBreakdownNode[];
};
type Workbook = {
  _id?: string;
  workbookType: WorkbookType;
  workbookNo?: string;
  title: string;
  periods: Period[];
  columns: AmountColumn[];
  rows: WorkbookRow[];
  updatedAt?: string;
};
type WorkbookSummary = Pick<
  Workbook,
  "_id" | "workbookType" | "workbookNo" | "title" | "periods" | "columns" | "updatedAt"
>;

const API = "/reports/financial-workbooks";
const typeMeta: Record<
  WorkbookType,
  { title: string; singular: string; icon: typeof FileSpreadsheet; description: string }
> = {
  ANNEXURE: {
    title: "Annexures",
    singular: "annexure",
    icon: FileSpreadsheet,
    description: "Build any supporting schedule from account heads and approved vouchers.",
  },
  NOTE: {
    title: "Financial Notes",
    singular: "note",
    icon: FileSpreadsheet,
    description: "Create notes with account figures, annexure lines and calculations.",
  },
  REPORT: {
    title: "Financial Reports",
    singular: "report",
    icon: Calculator,
    description: "Create statements from account heads, notes, annexures and calculations.",
  },
};

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function defaultPeriods(): Period[] {
  const now = new Date();
  const yearEnd = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return [
    {
      periodId: makeId("period"),
      label: "Current period",
      start: `${yearEnd - 1}-07-01`,
      end: `${yearEnd}-06-30`,
    },
    {
      periodId: makeId("period"),
      label: "Comparative period",
      start: `${yearEnd - 2}-07-01`,
      end: `${yearEnd - 1}-06-30`,
      isComparative: true,
    },
  ];
}

function blankCell(columnId: string): CellConfig {
  return {
    columnId,
    sourceType: "blank",
    accountIds: [],
    basis: "movement",
    sourceWorkbookId: "",
    sourceRowId: "",
    sourceColumnId: "",
    formulaTerms: [],
    manualValues: [],
    reverseSign: false,
  };
}

function blankRow(columns: AmountColumn[], kind: WorkbookRow["kind"] = "normal"): WorkbookRow {
  return {
    rowId: makeId("row"),
    label: kind === "heading" ? "New section" : "",
    kind,
    operation: "none",
    customPrefix: "",
    cells: columns.map((column) => blankCell(column.columnId)),
  };
}

function workbookTemplate(
  workbookType: WorkbookType,
  periods: Period[],
  template: "blank" | "costOfSales" | "profitLoss" | "ppe",
): Workbook {
  const column = (label = "Amount"): AmountColumn => ({
    columnId: makeId("column"),
    label,
  });
  const makeRow = (
    label: string,
    kind: WorkbookRow["kind"] = "normal",
    operation: WorkbookRow["operation"] = "none",
  ): WorkbookRow => ({
    rowId: makeId("row"),
    label,
    kind,
    operation,
    customPrefix: "",
    cells: [],
  });
  const formula = (columnId: string, formulaTerms: FormulaTerm[]): CellConfig => ({
    ...blankCell(columnId),
    sourceType: "formula",
    formulaTerms,
  });
  const formulaTerm = (
    rowId: string,
    columnId: string,
    operation: FormulaTerm["operation"] = "add",
  ): FormulaTerm => ({ rowId, columnId, operation });
  const manual = (columnId: string): CellConfig => ({
    ...blankCell(columnId),
    sourceType: "manual",
    manualValues: periods.map((period) => ({ periodId: period.periodId, amount: 0 })),
  });

  if (workbookType === "ANNEXURE" && template === "ppe") {
    const columnLabels = [
      "Opening cost",
      "Additions",
      "Disposals",
      "Closing cost",
      "Rate (%) / fixed annual amount",
      "Opening depreciation",
      "Depreciation charge",
      "Other depreciation adjustments",
      "Depreciation removed on disposals",
      "Closing depreciation",
      "Written-down value",
    ];
    const columns = columnLabels.map((label) => column(label));
    const asset = makeRow("Plant and machinery");
    asset.cells = [
      blankCell(columns[0].columnId),
      blankCell(columns[1].columnId),
      blankCell(columns[2].columnId),
      formula(columns[3].columnId, [
        formulaTerm(asset.rowId, columns[0].columnId),
        formulaTerm(asset.rowId, columns[1].columnId),
        formulaTerm(asset.rowId, columns[2].columnId, "less"),
      ]),
      manual(columns[4].columnId),
      blankCell(columns[5].columnId),
      blankCell(columns[6].columnId),
      blankCell(columns[7].columnId),
      blankCell(columns[8].columnId),
      formula(columns[9].columnId, [
        formulaTerm(asset.rowId, columns[5].columnId),
        formulaTerm(asset.rowId, columns[6].columnId),
        formulaTerm(asset.rowId, columns[7].columnId),
        formulaTerm(asset.rowId, columns[8].columnId, "less"),
      ]),
      formula(columns[10].columnId, [
        formulaTerm(asset.rowId, columns[3].columnId),
        formulaTerm(asset.rowId, columns[9].columnId, "less"),
      ]),
    ];
    return {
      workbookType,
      title: "Schedule of Property, Plant & Equipment",
      periods,
      columns,
      rows: [asset],
    };
  }

  const columns = [column()];
  const amountColumn = columns[0].columnId;
  if (workbookType === "NOTE" && template === "costOfSales") {
    const rows = [
      makeRow("Opening Stock of Raw Materials"),
      makeRow("Purchase of Raw Materials", "normal", "add"),
      makeRow("Raw Material Available for Consumption", "subtotal"),
      makeRow("Closing Stock of Raw Materials", "normal", "less"),
      makeRow("Raw Materials Consumed", "subtotal"),
      makeRow("Manufacturing Expense", "normal", "add"),
      makeRow("Cost of Goods Manufactured", "subtotal"),
      makeRow("Opening Stock of Finished Goods", "normal", "add"),
      makeRow("Cost of Goods Available for Sale", "subtotal"),
      makeRow("Closing Stock of Finished Goods", "normal", "less"),
      makeRow("Cost of Sales", "total"),
    ];
    rows[2].cells = [formula(amountColumn, [
      formulaTerm(rows[0].rowId, amountColumn),
      formulaTerm(rows[1].rowId, amountColumn),
    ])];
    rows[4].cells = [formula(amountColumn, [
      formulaTerm(rows[2].rowId, amountColumn),
      formulaTerm(rows[3].rowId, amountColumn, "less"),
    ])];
    rows[6].cells = [formula(amountColumn, [
      formulaTerm(rows[4].rowId, amountColumn),
      formulaTerm(rows[5].rowId, amountColumn),
    ])];
    rows[8].cells = [formula(amountColumn, [
      formulaTerm(rows[6].rowId, amountColumn),
      formulaTerm(rows[7].rowId, amountColumn),
    ])];
    rows[10].cells = [formula(amountColumn, [
      formulaTerm(rows[8].rowId, amountColumn),
      formulaTerm(rows[9].rowId, amountColumn, "less"),
    ])];
    return { workbookType, title: "Cost of Sales", periods, columns, rows };
  }

  if (workbookType === "REPORT" && template === "profitLoss") {
    const rows = [
      makeRow("Revenue"),
      makeRow("Cost of Sales", "normal", "less"),
      makeRow("Gross Profit", "subtotal"),
      makeRow("Administrative, Selling and Distribution Expenses", "normal", "less"),
      makeRow("Profit from Operation", "subtotal"),
      makeRow("Finance Cost", "normal", "less"),
      makeRow("Profit before Taxes", "subtotal"),
      makeRow("Tax Expenses", "normal", "less"),
      makeRow("Net Profit / (Loss) after Tax", "total"),
      makeRow("Other Comprehensive Income", "normal", "add"),
      makeRow("Total Comprehensive Income", "total"),
    ];
    rows[2].cells = [formula(amountColumn, [
      formulaTerm(rows[0].rowId, amountColumn),
      formulaTerm(rows[1].rowId, amountColumn, "less"),
    ])];
    rows[4].cells = [formula(amountColumn, [
      formulaTerm(rows[2].rowId, amountColumn),
      formulaTerm(rows[3].rowId, amountColumn, "less"),
    ])];
    rows[6].cells = [formula(amountColumn, [
      formulaTerm(rows[4].rowId, amountColumn),
      formulaTerm(rows[5].rowId, amountColumn, "less"),
    ])];
    rows[8].cells = [formula(amountColumn, [
      formulaTerm(rows[6].rowId, amountColumn),
      formulaTerm(rows[7].rowId, amountColumn, "less"),
    ])];
    rows[10].cells = [formula(amountColumn, [
      formulaTerm(rows[8].rowId, amountColumn),
      formulaTerm(rows[9].rowId, amountColumn),
    ])];
    return {
      workbookType,
      title: "Statement of Profit or Loss and Other Comprehensive Income",
      periods,
      columns,
      rows,
    };
  }

  return {
    workbookType,
    title: `New ${typeMeta[workbookType].singular}`,
    periods,
    columns,
    rows: [blankRow(columns)],
  };
}

function cleanDate(value?: string) {
  return value ? value.slice(0, 10) : "";
}

function periodText(period: Period) {
  return `${period.start} to ${period.end}`;
}

function cellSourceLabel(cell?: CellConfig) {
  if (!cell || cell.sourceType === "blank") return "Choose source";
  if (cell.sourceType === "account") {
    const basis =
      cell.basis === "opening"
        ? "Balance at beginning"
        : cell.basis === "closing"
          ? "Balance at period end"
          : "Period movements";
    return `Account · ${basis}`;
  }
  if (cell.sourceType === "workbook") return "Linked worksheet";
  if (cell.sourceType === "formula") return "Calculation";
  return "Manual amount";
}

const money = (value: number | undefined) => {
  const amount = Number(value || 0);
  if (Math.abs(amount) < 0.005) return "-";
  const formatted = new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  return amount < 0 ? `(${formatted})` : formatted;
};

function AccountBreakdownTable({
  roots,
  periods,
}: {
  roots: AccountBreakdownNode[];
  periods: Period[];
}) {
  const renderNode = (node: AccountBreakdownNode, depth: number): ReactNode => (
    <tr key={node.accountId} className={depth === 0 ? "bg-slate-50 font-semibold" : "border-t border-slate-100"}>
      <td className="min-w-60 px-3 py-2" style={{ paddingLeft: `${12 + depth * 20}px` }}>
        <span className="block text-xs text-slate-800">{node.code} · {node.name}</span>
      </td>
      {periods.map((period) => (
        <td key={period.periodId} className="min-w-32 px-3 py-2 text-right tabular-nums">
          <span className="block">{money(node.values[period.periodId])}</span>
          {node.children.length > 0 && (
            <span className="block text-[10px] font-normal text-slate-500">
              Own balance: {money(node.directValues[period.periodId])}
            </span>
          )}
        </td>
      ))}
    </tr>
  );
  const renderTree = (node: AccountBreakdownNode, depth: number): ReactNode[] => [
    renderNode(node, depth),
    ...node.children.flatMap((child) => renderTree(child, depth + 1)),
  ];

  if (!roots.length) {
    return <p className="rounded-lg border border-dashed p-5 text-center text-sm text-slate-500">No account balances are available for this selection and period.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse text-xs">
        <thead className="bg-slate-100 text-slate-600">
          <tr>
            <th className="px-3 py-2 text-left">Account head</th>
            {periods.map((period) => (
              <th key={period.periodId} className="min-w-32 px-3 py-2 text-right">
                {period.label}<span className="mt-0.5 block text-[10px] font-normal">{periodText(period)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{roots.flatMap((root) => renderTree(root, 0))}</tbody>
      </table>
    </div>
  );
}

export default function FinancialWorkbookManager({
  workbookType,
}: {
  workbookType: WorkbookType;
}) {
  const meta = typeMeta[workbookType];
  const Icon = meta.icon;
  const requestedWorkbookId = useRef("");
  const previewSequence = useRef(0);
  const [workbooks, setWorkbooks] = useState<WorkbookSummary[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccountOption[]>([]);
  const [allSources, setAllSources] = useState<WorkbookSummary[]>([]);
  const [workbook, setWorkbook] = useState<Workbook | null>(null);
  const [previewRows, setPreviewRows] = useState<WorkbookRow[]>([]);
  const [editingCell, setEditingCell] = useState<{ rowId: string; columnId: string } | null>(null);
  const [cellDraft, setCellDraft] = useState<CellConfig | null>(null);
  const [sourceDetails, setSourceDetails] = useState<Workbook | null>(null);
  const [workbookMode, setWorkbookMode] = useState<"view" | "edit">("view");
  const [accountBreakdown, setAccountBreakdown] = useState<{
    title: string;
    roots: AccountBreakdownNode[];
    periods: Period[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingWorkbook, setLoadingWorkbook] = useState(false);
  const [loadingAccountBreakdown, setLoadingAccountBreakdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [listResponse, accountResponse, sourceResponse] = await Promise.all([
        api.get(API, { params: { type: workbookType } }),
        api.get(`${API}/accounts`),
        api.get(API),
      ]);
      const list = listResponse.data?.data;
      const accountRows = accountResponse.data?.data;
      const sources = sourceResponse.data?.data;
      if (!Array.isArray(list) || !Array.isArray(accountRows) || !Array.isArray(sources)) {
        throw new Error("The workbook service returned an unexpected response");
      }
      setWorkbooks(list);
      setAccounts(accountRows.map((account: any) => ({
        ...account,
        _id: String(account._id),
        parent: account.parent ? String(account.parent) : undefined,
      })));
      setAllSources(sources);
    } catch (requestError: any) {
      const message =
        requestError?.response?.data?.message ||
        requestError?.message ||
        `Could not load ${meta.title.toLowerCase()}`;
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [meta.title, workbookType]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openNew = (template: "blank" | "costOfSales" | "profitLoss" | "ppe" = "blank") => {
    const periods = defaultPeriods();
    setWorkbook(workbookTemplate(workbookType, periods, template));
    setWorkbookMode("edit");
    setPreviewRows([]);
    setError("");
  };

  const openExisting = useCallback(async (id: string, mode: "view" | "edit" = "view") => {
    setLoadingWorkbook(true);
    setError("");
    try {
      const response = await api.get(`${API}/${id}`);
      const data = response.data?.data;
      if (!data?._id) throw new Error("Worksheet details were not returned");
      const loaded: Workbook = {
        ...data,
        periods: (data.periods || []).map((period: Period) => ({
          ...period,
          start: cleanDate(period.start),
          end: cleanDate(period.end),
        })),
      };
      setWorkbook(loaded);
      setWorkbookMode(mode);
      setPreviewRows(loaded.rows || []);
    } catch (requestError: any) {
      const message =
        requestError?.response?.data?.message ||
        requestError?.message ||
        "Could not open this worksheet";
      setError(message);
      toast.error(message);
    } finally {
      setLoadingWorkbook(false);
    }
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("workbookId");
    if (!id || requestedWorkbookId.current === id || loading) return;
    requestedWorkbookId.current = id;
    void openExisting(id);
  }, [loading, openExisting]);

  useEffect(() => {
    if (!workbook) return;
    if (
      !workbook.title.trim() ||
      workbook.periods.some((period) => !period.start || !period.end || !period.label.trim()) ||
      workbook.columns.some((column) => !column.label.trim()) ||
      workbook.rows.some((row) =>
        !row.label.trim() ||
        (row.operation === "custom" && !row.customPrefix?.trim()),
      )
    ) {
      setPreviewRows([]);
      setError("");
      return;
    }
    const sequence = ++previewSequence.current;
    const timer = window.setTimeout(async () => {
      try {
        const response = await api.post(`${API}/preview`, workbook);
        if (sequence === previewSequence.current) {
          const rows = response.data?.data?.rows;
          if (!Array.isArray(rows)) throw new Error("Worksheet calculations were not returned");
          setPreviewRows(rows);
          setError("");
        }
      } catch (requestError: any) {
        if (sequence !== previewSequence.current) return;
        const message =
          requestError?.response?.data?.message ||
          requestError?.message ||
          "Could not calculate the worksheet";
        setError(message);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [workbook]);

  const sourceOptions = useMemo(
    () =>
      allSources.filter((source) =>
        workbookType === "NOTE"
          ? source.workbookType === "ANNEXURE"
          : workbookType === "REPORT"
            ? source.workbookType === "NOTE" || source.workbookType === "ANNEXURE"
            : false,
      ),
    [allSources, workbookType],
  );

  const updateWorkbook = (patch: Partial<Workbook>) =>
    setWorkbook((current) => current ? { ...current, ...patch } : current);

  const updateRow = (rowId: string, patch: Partial<WorkbookRow>) => {
    setWorkbook((current) => current
      ? {
          ...current,
          rows: current.rows.map((row) =>
            row.rowId === rowId ? { ...row, ...patch } : row,
          ),
        }
      : current);
  };

  const addRow = (
    kind: WorkbookRow["kind"] = "normal",
    sourceType: CellConfig["sourceType"] = "blank",
  ) => {
    if (!workbook) return;
    const row = blankRow(workbook.columns, kind);
    if (sourceType === "manual") {
      row.cells = row.cells.map((cell) => ({
        ...cell,
        sourceType,
        manualValues: workbook.periods.map((period) => ({
          periodId: period.periodId,
          amount: 0,
        })),
      }));
    }
    setWorkbook({
      ...workbook,
      rows: [...workbook.rows, row],
    });
  };

  const moveRow = (rowIndex: number, direction: -1 | 1) => {
    if (!workbook) return;
    const target = rowIndex + direction;
    if (target < 0 || target >= workbook.rows.length) return;
    const rows = [...workbook.rows];
    [rows[rowIndex], rows[target]] = [rows[target], rows[rowIndex]];
    updateWorkbook({ rows });
  };

  const removeRow = (rowId: string) => {
    if (!workbook) return;
    updateWorkbook({
      rows: workbook.rows
        .filter((row) => row.rowId !== rowId)
        .map((row) => ({
          ...row,
          cells: row.cells.map((cell) => {
            if (cell.sourceType !== "formula") return cell;
            const formulaTerms = cell.formulaTerms.filter((term) => term.rowId !== rowId);
            return formulaTerms.length
              ? { ...cell, formulaTerms }
              : { ...blankCell(cell.columnId) };
          }),
        })),
    });
  };

  const addColumn = () => {
    if (!workbook) return;
    const column = { columnId: makeId("column"), label: "New amount" };
    updateWorkbook({
      columns: [...workbook.columns, column],
      rows: workbook.rows.map((row) => ({
        ...row,
        cells: [...row.cells, blankCell(column.columnId)],
      })),
    });
  };

  const removeColumn = (columnId: string) => {
    if (!workbook || workbook.columns.length <= 1) return;
    updateWorkbook({
      columns: workbook.columns.filter((column) => column.columnId !== columnId),
      rows: workbook.rows.map((row) => ({
        ...row,
        cells: row.cells
          .filter((cell) => cell.columnId !== columnId)
          .map((cell) => {
            if (cell.sourceType !== "formula") return cell;
            const formulaTerms = cell.formulaTerms.filter((term) => term.columnId !== columnId);
            return formulaTerms.length
              ? { ...cell, formulaTerms }
              : { ...blankCell(cell.columnId) };
          }),
      })),
    });
  };

  const addComparison = () => {
    if (!workbook) return;
    const previous = workbook.periods[workbook.periods.length - 1];
    const startDate = new Date(`${previous.start}T00:00:00`);
    const endDate = new Date(`${previous.end}T00:00:00`);
    startDate.setFullYear(startDate.getFullYear() - 1);
    endDate.setFullYear(endDate.getFullYear() - 1);
    const period = {
      periodId: makeId("period"),
      label: `Comparison ${workbook.periods.length}`,
      start: localDate(startDate),
      end: localDate(endDate),
      isComparative: true,
    };
    updateWorkbook({ periods: [...workbook.periods, period] });
  };

  const updatePeriod = (periodId: string, patch: Partial<Period>) => {
    if (!workbook) return;
    updateWorkbook({
      periods: workbook.periods.map((period) =>
        period.periodId === periodId ? { ...period, ...patch } : period,
      ),
    });
  };

  const removePeriod = (periodId: string) => {
    if (!workbook || workbook.periods.length <= 1) return;
    updateWorkbook({
      periods: workbook.periods.filter((period) => period.periodId !== periodId),
      rows: workbook.rows.map((row) => ({
        ...row,
        cells: row.cells.map((cell) => ({
          ...cell,
          manualValues: cell.manualValues.filter((entry) => entry.periodId !== periodId),
        })),
      })),
    });
  };

  const openCellEditor = (row: WorkbookRow, column: AmountColumn) => {
    const cell = row.cells.find((item) => item.columnId === column.columnId);
    setEditingCell({ rowId: row.rowId, columnId: column.columnId });
    const draft = cell ? structuredClone(cell) : blankCell(column.columnId);
    setCellDraft(draft);
    setSourceDetails(null);
    if (draft.sourceType === "workbook" && draft.sourceWorkbookId) {
      void loadSourceDetails(draft.sourceWorkbookId);
    }
  };

  const loadSourceDetails = async (id: string) => {
    try {
      const response = await api.get(`${API}/${id}`);
      const source = response.data?.data;
      if (!source?._id) throw new Error("The linked worksheet was not returned");
      setSourceDetails(source);
    } catch (requestError: any) {
      toast.error(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Could not load the linked worksheet",
      );
    }
  };

  const openSavedAccountBreakdown = (row: WorkbookRow, column: AmountColumn) => {
    const evaluatedRow = previewRows.find((item) => item.rowId === row.rowId);
    setAccountBreakdown({
      title: `${row.label} · ${column.label}`,
      roots: evaluatedRow?.accountBreakdown?.[column.columnId] || [],
      periods: workbook?.periods || [],
    });
  };

  const previewSelectedAccountBreakdown = async () => {
    if (!workbook || !editingCell || !cellDraft) return;
    setLoadingAccountBreakdown(true);
    try {
      const rows = workbook.rows.map((row) =>
        row.rowId !== editingCell.rowId
          ? row
          : {
              ...row,
              cells: row.cells.map((cell) =>
                cell.columnId === editingCell.columnId ? cellDraft : cell,
              ),
            },
      );
      const response = await api.post(`${API}/preview`, { ...workbook, rows });
      const evaluatedRow = response.data?.data?.rows?.find(
        (row: WorkbookRow) => row.rowId === editingCell.rowId,
      );
      if (!evaluatedRow) throw new Error("Account details were not returned");
      const activeRow = workbook.rows.find((row) => row.rowId === editingCell.rowId);
      const activeColumn = workbook.columns.find(
        (column) => column.columnId === editingCell.columnId,
      );
      setAccountBreakdown({
        title: `${activeRow?.label || "Worksheet line"} · ${activeColumn?.label || "Amount"}`,
        roots: evaluatedRow.accountBreakdown?.[editingCell.columnId] || [],
        periods: workbook.periods,
      });
    } catch (requestError: any) {
      toast.error(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Could not load account balances",
      );
    } finally {
      setLoadingAccountBreakdown(false);
    }
  };

  const selectSourceWorkbook = async (id: string) => {
    if (!cellDraft) return;
    setCellDraft({
      ...cellDraft,
      sourceWorkbookId: id,
      sourceRowId: "",
      sourceColumnId: "",
    });
    setSourceDetails(null);
    if (!id) return;
    await loadSourceDetails(id);
  };

  const saveCell = () => {
    if (!workbook || !editingCell || !cellDraft) return;
    updateRow(editingCell.rowId, {
      cells: workbook.rows
        .find((row) => row.rowId === editingCell.rowId)!
        .cells.map((cell) =>
          cell.columnId === editingCell.columnId ? cellDraft : cell,
        ),
    });
    setEditingCell(null);
    setCellDraft(null);
  };

  const saveWorkbook = async () => {
    if (!workbook || !workbook.title.trim()) {
      setError("Enter a name for this worksheet.");
      return;
    }
    setSaving(true);
    try {
      const response = workbook._id
        ? await api.put(`${API}/${workbook._id}`, workbook)
        : await api.post(API, workbook);
      const id = response.data?.data?._id;
      if (!id) throw new Error("The saved worksheet was not returned");
      toast.success(`${meta.singular[0].toUpperCase()}${meta.singular.slice(1)} saved`);
      await loadList();
      await openExisting(id, "edit");
    } catch (requestError: any) {
      const message =
        requestError?.response?.data?.message ||
        requestError?.message ||
        `Could not save ${meta.singular}`;
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const deleteWorkbook = async (summary: WorkbookSummary) => {
    if (!summary._id || !window.confirm(`Delete "${summary.title}"?`)) return;
    try {
      await api.delete(`${API}/${summary._id}`);
      toast.success(`${meta.singular[0].toUpperCase()}${meta.singular.slice(1)} deleted`);
      await loadList();
    } catch (requestError: any) {
      toast.error(
        requestError?.response?.data?.message ||
          requestError?.message ||
          `Could not delete ${meta.singular}`,
      );
    }
  };

  const exportWorkbook = () => {
    if (!workbook) return;
    const header = [
      "Particulars",
      ...workbook.periods.flatMap((period) =>
        workbook.columns.map((column) => `${period.label} · ${column.label}`),
      ),
    ];
    const rows: (string | number)[][] = [header];
    for (const row of previewRows) {
      rows.push([
        `${row.operation === "add" ? "Add: " : row.operation === "less" ? "Less: " : row.operation === "custom" ? `${row.customPrefix} ` : ""}${row.label}`,
        ...workbook.periods.flatMap((period) =>
          workbook.columns.map((column) =>
            Number(row.values?.[period.periodId]?.[column.columnId] || 0),
          ),
        ),
      ]);
    }
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, workbook.title.slice(0, 31) || "Worksheet");
    XLSX.writeFile(book, `${workbook.title.replace(/[\\/:*?"<>|]+/g, "-")}.xlsx`);
  };

  if (workbook) {
    const viewOnly = workbookMode === "view";
    const cellRow = editingCell
      ? workbook.rows.find((row) => row.rowId === editingCell.rowId)
      : undefined;
    const cellColumn = editingCell
      ? workbook.columns.find((column) => column.columnId === editingCell.columnId)
      : undefined;
    const previousRows = editingCell
      ? workbook.rows.slice(0, workbook.rows.findIndex((row) => row.rowId === editingCell.rowId))
      : [];
    const currentColumnIndex = editingCell
      ? workbook.columns.findIndex((column) => column.columnId === editingCell.columnId)
      : -1;
    const formulaRows = [
      ...previousRows.filter((row) => row.kind !== "heading"),
      ...(cellRow && cellRow.kind !== "heading" && currentColumnIndex > 0
        ? [cellRow]
        : []),
    ];
    const formulaColumnsForRow = (rowId: string) =>
      rowId === cellRow?.rowId
        ? workbook.columns.slice(0, currentColumnIndex)
        : workbook.columns;
    const availableSourceRows =
      sourceDetails?.rows.filter((row) => row.kind !== "heading") || [];

    return (
      <main className="min-h-screen bg-slate-100 p-3 md:p-5">
        <div className="mx-auto max-w-[1600px] space-y-3">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3 shadow-sm">
            <div className="flex min-w-0 items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => { setWorkbook(null); setWorkbookMode("view"); setEditingCell(null); setCellDraft(null); setAccountBreakdown(null); }}>All {meta.title}</Button>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
                  Financial worksheet · {workbook.workbookNo || "New"} {viewOnly && "· View only"}
                </p>
                {viewOnly ? (
                  <h1 className="truncate text-lg font-bold text-slate-900">{workbook.title}</h1>
                ) : (
                  <Input
                    aria-label="Worksheet title"
                    className="h-8 max-w-lg border-0 px-0 text-lg font-bold shadow-none focus-visible:ring-0"
                    value={workbook.title}
                    onChange={(event) => updateWorkbook({ title: event.target.value })}
                  />
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={exportWorkbook}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Excel</Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-1.5 h-4 w-4" />Print</Button>
              {viewOnly ? (
                <Button size="sm" onClick={() => setWorkbookMode("edit")} className="bg-emerald-700 text-white hover:bg-emerald-800">
                  <Pencil className="mr-1.5 h-4 w-4" />Edit worksheet
                </Button>
              ) : (
                <Button size="sm" onClick={saveWorkbook} disabled={saving} className="bg-emerald-700 text-white hover:bg-emerald-800">
                  {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
                  {workbook._id ? "Save changes" : "Save worksheet"}
                </Button>
              )}
            </div>
          </header>

          <details className="group rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-slate-700" open={workbookType === "NOTE" && workbook.title === "Cost of Sales"}>
            <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-emerald-900">
              <BookOpen className="h-4 w-4" />Simple guide for this worksheet
              <span className="ml-auto text-[10px] font-normal text-emerald-800">Open for step-by-step help</span>
            </summary>
            {workbookType === "NOTE" && workbook.title.toLowerCase().includes("cost of sales") ? (
              <div className="mt-3 grid gap-2 leading-relaxed md:grid-cols-3">
                <p><strong>1. Opening stock:</strong> choose the inventory account and use “Balance at the beginning”. It comes from approved vouchers before the period starts, so consecutive periods naturally carry forward.</p>
                <p><strong>2. Purchases:</strong> choose the purchase or stock account and use “Movement during the selected period”. Mark this line Add.</p>
                <p><strong>3. Closing stock:</strong> use “Balance at the end” or enter the approved stocktake value manually, then mark Less. The sheet calculates opening + purchases − closing = stock consumed.</p>
                <p className="md:col-span-3"><strong>Important:</strong> if a stocktake differs from the ledger balance, record the approved adjustment voucher so next period’s opening balance agrees with the closing stock.</p>
              </div>
            ) : workbookType === "NOTE" ? (
              <div className="mt-3 grid gap-2 leading-relaxed md:grid-cols-3">
                <p><strong>1. Name the note:</strong> use a clear heading and add one line for each particular.</p>
                <p><strong>2. Choose the value:</strong> use an account balance/activity, link an annexure, or enter an approved manual amount.</p>
                <p><strong>3. Explain the total:</strong> use a calculated line and choose Add or Less for each line in the calculation. Add comparison periods when needed.</p>
                <p className="md:col-span-3">Opening comes from approved entries before the period; closing is the balance at period end. Selecting a parent account includes its sub-heads.</p>
              </div>
            ) : workbookType === "ANNEXURE" ? (
              <div className="mt-3 grid gap-2 leading-relaxed md:grid-cols-3">
                <p><strong>Cost:</strong> opening cost + additions − disposals = closing cost.</p>
                <p><strong>Depreciation:</strong> opening accumulated depreciation + this year’s charge + adjustments − depreciation removed on disposals = closing accumulated depreciation.</p>
                <p><strong>Written-down value:</strong> closing cost − closing accumulated depreciation. Record the approved rate or fixed annual amount, then link or enter the approved charge. The worksheet does not assume a depreciation method.</p>
                <p className="md:col-span-3">Use one line per asset class. Select an account head to see its sub-head balances, or enter approved asset-register figures manually.</p>
              </div>
            ) : (
              <div className="mt-3 grid gap-2 leading-relaxed md:grid-cols-3">
                <p><strong>1. Add statement lines:</strong> use the Profit or Loss layout or start with your own rows.</p>
                <p><strong>2. Link values:</strong> choose account heads, approved vouchers, saved notes, annexures or calculations.</p>
                <p><strong>3. Check both periods:</strong> compare the figures, then save. Use View to read a saved report without changing it.</p>
              </div>
            )}
          </details>

          <Card className="border-slate-200 shadow-sm">
            <CardContent className="flex flex-wrap items-center gap-3 p-3">
              {workbook.periods.map((period, index) => (
                <div key={period.periodId} className="flex flex-wrap items-end gap-2 rounded-lg border bg-slate-50 p-2">
                  <label className="space-y-1 text-[10px] font-semibold uppercase text-slate-500">
                    {index === 0 ? "Current period" : `Comparison ${index}`}
                    {viewOnly ? (
                      <span className="block rounded bg-white px-2 py-2 text-xs font-normal normal-case text-slate-700">{period.label}</span>
                    ) : (
                      <Input
                        type="text"
                        value={period.label}
                        onChange={(event) => updatePeriod(period.periodId, { label: event.target.value })}
                        className="h-8 w-40 bg-white text-xs font-normal normal-case"
                        aria-label={`Period label ${index + 1}`}
                      />
                    )}
                  </label>
                  <label className="space-y-1 text-[10px] font-semibold uppercase text-slate-500">
                    From
                    {viewOnly ? <span className="block rounded bg-white px-2 py-2 text-xs font-normal text-slate-700">{period.start}</span> : <Input type="date" value={period.start} onChange={(event) => updatePeriod(period.periodId, { start: event.target.value })} className="h-8 bg-white text-xs" />}
                  </label>
                  <label className="space-y-1 text-[10px] font-semibold uppercase text-slate-500">
                    To
                    {viewOnly ? <span className="block rounded bg-white px-2 py-2 text-xs font-normal text-slate-700">{period.end}</span> : <Input type="date" value={period.end} onChange={(event) => updatePeriod(period.periodId, { end: event.target.value })} className="h-8 bg-white text-xs" />}
                  </label>
                  {!viewOnly && index > 0 && (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500" onClick={() => removePeriod(period.periodId)} aria-label={`Remove ${period.label}`}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              {!viewOnly && <Button variant="outline" size="sm" onClick={addComparison}><Plus className="mr-1.5 h-4 w-4" />Add comparison year</Button>}
              <Badge variant="outline" className="ml-auto">{viewOnly ? "Read-only view" : "Voucher values use approved entries"}</Badge>
            </CardContent>
          </Card>

          {viewOnly ? (
            <div className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs text-slate-600">
              <Eye className="h-4 w-4 text-emerald-700" />This is a read-only copy. Choose <strong>Edit worksheet</strong> only when you want to make changes.
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-white p-2 shadow-sm">
              <span className="px-2 text-xs font-semibold text-slate-600">Add to worksheet:</span>
              <Button size="sm" variant="outline" onClick={() => addRow("normal")}><Plus className="mr-1 h-3.5 w-3.5" />Account line</Button>
              <Button size="sm" variant="outline" onClick={() => addRow("normal", "manual")}><Plus className="mr-1 h-3.5 w-3.5" />Manual line</Button>
              <Button size="sm" variant="outline" onClick={() => addRow("heading")}>Heading</Button>
              <Button size="sm" variant="outline" onClick={() => addRow("subtotal")}><Calculator className="mr-1 h-3.5 w-3.5" />Calculated line</Button>
              <Button size="sm" variant="outline" onClick={addColumn}><Plus className="mr-1 h-3.5 w-3.5" />Amount column</Button>
              <span className="ml-auto text-[11px] text-slate-500">Click an amount to choose its source or calculation.</span>
            </div>
          )}

          {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</div>}

          <Card className="overflow-hidden border-slate-300 shadow-sm">
            <CardContent className="p-0">
              <div className="border-b bg-white px-4 py-4 text-center">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-700">ANTAB AGRO LIMITED</p>
                <h1 className="mt-1 text-lg font-bold text-slate-900">{workbook.title}</h1>
                <p className="mt-1 text-[10px] text-slate-500">Amounts in BDT</p>
              </div>
              <div className="overflow-auto">
                <table className="min-w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-slate-100 text-slate-700">
                      <th rowSpan={2} className="sticky left-0 z-20 min-w-[380px] border border-slate-300 bg-slate-100 px-2 py-2 text-left">Particulars</th>
                      {workbook.periods.map((period) => (
                        <th key={period.periodId} colSpan={workbook.columns.length} className="min-w-40 border border-slate-300 px-2 py-2 text-center font-bold">
                          {period.label}<span className="mt-0.5 block text-[10px] font-normal text-slate-500">{periodText(period)}</span>
                        </th>
                      ))}
                    </tr>
                    <tr className="bg-slate-50 text-slate-600">
                      {workbook.periods.flatMap((period) =>
                        workbook.columns.map((column) => (
                          <th key={`${period.periodId}-${column.columnId}`} className="min-w-40 border border-slate-300 px-2 py-1.5 text-right">
                            <span className="flex items-center justify-end gap-1">
                              {viewOnly ? (
                                <span className="text-xs font-semibold text-slate-600">{column.label}</span>
                              ) : (
                                <input
                                  aria-label={`Amount column ${column.label}`}
                                  className="w-28 border-0 bg-transparent text-right text-xs font-semibold text-slate-600 outline-none focus:ring-1 focus:ring-emerald-600"
                                  value={column.label}
                                  onChange={(event) => updateWorkbook({
                                    columns: workbook.columns.map((item) =>
                                      item.columnId === column.columnId
                                        ? { ...item, label: event.target.value }
                                        : item,
                                    ),
                                  })}
                                />
                              )}
                              {!viewOnly && workbook.columns.findIndex((item) => item.columnId === column.columnId) > 0 && (
                                <button
                                  type="button"
                                  className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  onClick={() => removeColumn(column.columnId)}
                                  aria-label={`Remove ${column.label} column`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </span>
                          </th>
                        )),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {workbook.rows.map((row, rowIndex) => (
                      <tr key={row.rowId} className={row.kind === "heading" ? "bg-slate-100 font-bold" : row.kind === "total" ? "border-t-2 border-slate-700 bg-emerald-50 font-bold" : row.kind === "subtotal" ? "bg-slate-50 font-semibold" : "bg-white"}>
                        <td className={`sticky left-0 z-[1] border border-slate-200 p-1 ${row.kind === "heading" ? "bg-slate-100" : row.kind === "total" ? "bg-emerald-50" : row.kind === "subtotal" ? "bg-slate-50" : "bg-white"}`}>
                          <div className="flex items-center gap-1">
                            <span className="w-7 shrink-0 text-right font-mono text-[10px] text-slate-400">{rowIndex + 1}</span>
                            {viewOnly ? (
                              <span className="w-[68px] shrink-0 text-[10px] text-slate-500">
                                {row.operation === "add" ? "Add:" : row.operation === "less" ? "Less:" : row.operation === "custom" ? row.customPrefix : ""}
                              </span>
                            ) : (
                              <select
                                value={row.operation}
                                onChange={(event) => updateRow(row.rowId, { operation: event.target.value as WorkbookRow["operation"] })}
                                className="h-7 w-[68px] shrink-0 border-0 bg-transparent text-[10px] text-slate-500 focus:ring-0"
                                aria-label={`Add or less for ${row.label || `row ${rowIndex + 1}`}`}
                              >
                                <option value="none">—</option>
                                <option value="add">Add:</option>
                                <option value="less">Less:</option>
                                <option value="custom">Other</option>
                              </select>
                            )}
                            {!viewOnly && row.operation === "custom" && (
                              <Input
                                aria-label={`Custom prefix for ${row.label || `row ${rowIndex + 1}`}`}
                                value={row.customPrefix || ""}
                                onChange={(event) => updateRow(row.rowId, { customPrefix: event.target.value })}
                                placeholder="e.g. Include:"
                                className="h-7 w-24 border-0 bg-transparent px-1 text-[10px] shadow-none focus-visible:ring-1 focus-visible:ring-emerald-600"
                              />
                            )}
                            {viewOnly ? (
                              <span className="min-w-0 flex-1 px-1 text-xs text-slate-800">{row.label}</span>
                            ) : (
                              <Input
                                value={row.label}
                                onChange={(event) => updateRow(row.rowId, { label: event.target.value })}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter") {
                                    event.preventDefault();
                                    addRow("normal");
                                  }
                                }}
                                placeholder={row.kind === "heading" ? "Section heading" : "Type a particular"}
                                className="h-8 border-0 bg-transparent px-1 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-emerald-600"
                              />
                            )}
                            {[...new Set(row.cells
                              .filter((cell) => cell.sourceType === "workbook")
                              .map((cell) => cell.sourceWorkbookId))]
                              .map((sourceId) => {
                                const source = allSources.find((item) => item._id === sourceId);
                                if (!source) return null;
                                const href = source.workbookType === "NOTE"
                                  ? "/accounts/reports/financial/financial-notes"
                                  : source.workbookType === "ANNEXURE"
                                    ? "/accounts/reports/financial/annexures"
                                    : "/accounts/reports/financial/reports";
                                return (
                                  <Link
                                    key={sourceId}
                                    href={`${href}?workbookId=${sourceId}`}
                                    className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[9px] font-semibold text-emerald-800 hover:underline"
                                    title={source.title}
                                  >
                                    {source.workbookNo}
                                  </Link>
                                );
                              })}
                            {viewOnly ? (
                              <span className="w-[82px] shrink-0 text-[10px] text-slate-500">{row.kind === "normal" ? "Line" : row.kind}</span>
                            ) : (
                              <>
                                <select
                                  value={row.kind}
                                  onChange={(event) => updateRow(row.rowId, { kind: event.target.value as WorkbookRow["kind"] })}
                                  className="h-7 w-[82px] shrink-0 border-0 bg-transparent text-[10px] text-slate-500 focus:ring-0"
                                  aria-label={`Row style for ${row.label || `row ${rowIndex + 1}`}`}
                                >
                                  <option value="normal">Line</option>
                                  <option value="heading">Heading</option>
                                  <option value="subtotal">Subtotal</option>
                                  <option value="total">Total</option>
                                </select>
                                <div className="flex shrink-0">
                                  <Button variant="ghost" size="icon" className="h-7 w-6" onClick={() => moveRow(rowIndex, -1)} aria-label="Move row up"><ArrowUp className="h-3 w-3" /></Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-6" onClick={() => moveRow(rowIndex, 1)} aria-label="Move row down"><ArrowDown className="h-3 w-3" /></Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-6 text-rose-600" onClick={() => removeRow(row.rowId)} aria-label={`Remove ${row.label || "row"}`}><Trash2 className="h-3 w-3" /></Button>
                                </div>
                              </>
                            )}
                          </div>
                        </td>
                        {workbook.periods.flatMap((period) =>
                          workbook.columns.map((column) => {
                            const cell = row.cells.find((item) => item.columnId === column.columnId);
                            const calculatedRow = previewRows.find((item) => item.rowId === row.rowId);
                            const value = calculatedRow?.values?.[period.periodId]?.[column.columnId];
                            const source = cellSourceLabel(cell);
                            return (
                              <td key={`${row.rowId}-${period.periodId}-${column.columnId}`} className="border border-slate-200 p-0 text-right">
                                <button
                                  type="button"
                                  disabled={row.kind === "heading" || (viewOnly && cell?.sourceType !== "account")}
                                  onClick={() => {
                                    if (viewOnly) openSavedAccountBreakdown(row, column);
                                    else openCellEditor(row, column);
                                  }}
                                  className={`flex min-h-9 w-full flex-col items-end justify-center px-2 py-1 text-right hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:cursor-default ${cell?.sourceType === "blank" || !cell ? "text-slate-300" : "text-slate-800"}`}
                                  title={`${source}${cell?.sourceType === "workbook" ? " · linked worksheet" : ""}`}
                                >
                                  <span className="tabular-nums">{cell?.sourceType === "blank" || !cell ? "—" : money(value)}</span>
                                  {cell?.sourceType !== "blank" && cell && <span className="flex items-center gap-1 text-[9px] font-normal text-slate-400">{source}{viewOnly && cell.sourceType === "account" && <Eye className="h-2.5 w-2.5" />}</span>}
                                </button>
                              </td>
                            );
                          }),
                        )}
                      </tr>
                    ))}
                    {!workbook.rows.length && (
                      <tr><td colSpan={1 + workbook.periods.length * workbook.columns.length} className="border border-slate-200 p-10 text-center text-sm text-slate-500">Start your worksheet with an account line, heading or calculation.</td></tr>
                    )}
                  </tbody>
                  <tfoot className="bg-slate-50">
                    <tr>
                      <td colSpan={1 + workbook.periods.length * workbook.columns.length} className="border border-slate-200 p-2 text-[10px] text-slate-500">
                        {viewOnly
                          ? "Account-backed amounts can be opened to inspect the selected account heads and their sub-head balances."
                          : "Select an amount cell to connect an account, link a note or annexure, enter a manual value, or add a calculation."}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>

          <Dialog open={Boolean(editingCell)} onOpenChange={(open) => { if (!open) { setEditingCell(null); setCellDraft(null); } }}>
            <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Set amount source</DialogTitle>
                <DialogDescription>
                  {cellRow?.label || "Worksheet line"} · {cellColumn?.label || "Amount"}
                </DialogDescription>
              </DialogHeader>
              {cellDraft && (
                <div className="space-y-4">
                  <label className="block space-y-1 text-xs font-medium text-slate-600">
                    Where should this amount come from?
                    <select
                      value={cellDraft.sourceType}
                      onChange={(event) => setCellDraft({
                        ...cellDraft,
                        sourceType: event.target.value as CellConfig["sourceType"],
                      })}
                      className="h-10 w-full rounded-md border bg-white px-3 text-sm"
                    >
                      <option value="account">Account heads and approved vouchers</option>
                      {workbookType !== "ANNEXURE" && <option value="workbook">Another note or annexure</option>}
                      <option value="formula">Add or subtract other worksheet lines</option>
                      <option value="manual">Enter an amount</option>
                      <option value="blank">Leave blank</option>
                    </select>
                  </label>

                  {cellDraft.sourceType === "account" && (
                    <div className="space-y-3 rounded-lg border bg-slate-50 p-3">
                      <label className="block space-y-1 text-xs font-medium text-slate-600">
                        Account heads
                        <AccountMultiSelect
                          accounts={accounts}
                          selected={cellDraft.accountIds}
                          onChange={(accountIds) => setCellDraft({ ...cellDraft, accountIds })}
                        />
                      </label>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        Choosing a parent account includes its sub-heads automatically. The account detail shows each child’s balance without adding it twice.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void previewSelectedAccountBreakdown()}
                        disabled={!cellDraft.accountIds.length || loadingAccountBreakdown}
                      >
                        {loadingAccountBreakdown ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Eye className="mr-1.5 h-3.5 w-3.5" />}
                        Preview account and sub-head balances
                      </Button>
                      <label className="block space-y-1 text-xs font-medium text-slate-600">
                        Which balance or activity?
                        <select
                          value={cellDraft.basis}
                          onChange={(event) => setCellDraft({ ...cellDraft, basis: event.target.value as CellConfig["basis"] })}
                          className="h-9 w-full rounded-md border bg-white px-3 text-sm"
                        >
                          <option value="movement">Activity during this period</option>
                          <option value="opening">Balance at the beginning</option>
                          <option value="closing">Balance at the period end</option>
                        </select>
                      </label>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        Opening is the approved ledger balance before the start date. Closing is opening plus approved activity through the end date. If a physical stocktake differs, use a manual amount and post the approved adjustment to the ledger.
                      </p>
                      <label className="flex items-center gap-2 text-xs text-slate-600">
                        <input type="checkbox" checked={cellDraft.reverseSign} onChange={(event) => setCellDraft({ ...cellDraft, reverseSign: event.target.checked })} />
                        Show this amount as a deduction
                      </label>
                    </div>
                  )}

                  {cellDraft.sourceType === "workbook" && workbookType !== "ANNEXURE" && (
                    <div className="space-y-3 rounded-lg border bg-slate-50 p-3">
                      <label className="block space-y-1 text-xs font-medium text-slate-600">
                        Choose a saved note or annexure
                        <select
                          value={cellDraft.sourceWorkbookId}
                          onChange={(event) => void selectSourceWorkbook(event.target.value)}
                          className="h-9 w-full rounded-md border bg-white px-3 text-sm"
                        >
                          <option value="">Select worksheet</option>
                          {sourceOptions.map((source) => (
                            <option key={source._id} value={source._id}>
                              {source.workbookNo} · {source.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      {sourceDetails && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block space-y-1 text-xs font-medium text-slate-600">
                            Line to use
                            <select
                              value={cellDraft.sourceRowId}
                              onChange={(event) => setCellDraft({ ...cellDraft, sourceRowId: event.target.value, sourceColumnId: "" })}
                              className="h-9 w-full rounded-md border bg-white px-3 text-sm"
                            >
                              <option value="">Select line</option>
                              {availableSourceRows.map((row) => <option key={row.rowId} value={row.rowId}>{row.label}</option>)}
                            </select>
                          </label>
                          <label className="block space-y-1 text-xs font-medium text-slate-600">
                            Amount column
                            <select
                              value={cellDraft.sourceColumnId}
                              onChange={(event) => setCellDraft({ ...cellDraft, sourceColumnId: event.target.value })}
                              className="h-9 w-full rounded-md border bg-white px-3 text-sm"
                            >
                              <option value="">Select amount</option>
                              {sourceDetails.columns.map((column) => <option key={column.columnId} value={column.columnId}>{column.label}</option>)}
                            </select>
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  {cellDraft.sourceType === "formula" && (
                    <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
                      <p className="text-xs font-semibold text-slate-700">Build this amount from lines above or earlier columns in this row</p>
                      {cellDraft.formulaTerms.map((term, index) => (
                        <div key={`${term.rowId}-${index}`} className="grid gap-2 sm:grid-cols-[100px_1fr_1fr_auto]">
                          <select
                            value={term.operation}
                            onChange={(event) => setCellDraft({
                              ...cellDraft,
                              formulaTerms: cellDraft.formulaTerms.map((item, itemIndex) => itemIndex === index ? { ...item, operation: event.target.value as FormulaTerm["operation"] } : item),
                            })}
                            className="h-9 rounded-md border bg-white px-2 text-sm"
                            aria-label="Add or subtract"
                          >
                            <option value="add">Add</option>
                            <option value="less">Less</option>
                          </select>
                          <select
                            value={term.rowId}
                            onChange={(event) => {
                              const rowId = event.target.value;
                              const columnId = formulaColumnsForRow(rowId)[0]?.columnId || "";
                              setCellDraft({
                                ...cellDraft,
                                formulaTerms: cellDraft.formulaTerms.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, rowId, columnId } : item,
                                ),
                              });
                            }}
                            className="h-9 rounded-md border bg-white px-2 text-sm"
                          >
                            <option value="">Choose earlier line</option>
                            {formulaRows.map((row) => <option key={row.rowId} value={row.rowId}>{row.label}</option>)}
                          </select>
                          <select
                            value={term.columnId}
                            onChange={(event) => setCellDraft({
                              ...cellDraft,
                              formulaTerms: cellDraft.formulaTerms.map((item, itemIndex) => itemIndex === index ? { ...item, columnId: event.target.value } : item),
                            })}
                            className="h-9 rounded-md border bg-white px-2 text-sm"
                          >
                            {formulaColumnsForRow(term.rowId).map((column) => <option key={column.columnId} value={column.columnId}>{column.label}</option>)}
                          </select>
                          <Button variant="ghost" size="icon" onClick={() => setCellDraft({ ...cellDraft, formulaTerms: cellDraft.formulaTerms.filter((_, itemIndex) => itemIndex !== index) })} aria-label="Remove calculation line"><X className="h-4 w-4" /></Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const sourceRow = formulaRows[0];
                          const sourceColumn = sourceRow
                            ? formulaColumnsForRow(sourceRow.rowId)[0]
                            : undefined;
                          if (!sourceRow || !sourceColumn) return;
                          setCellDraft({
                            ...cellDraft,
                            formulaTerms: [...cellDraft.formulaTerms, {
                              rowId: sourceRow.rowId,
                              columnId: sourceColumn.columnId,
                              operation: "add",
                            }],
                          });
                        }}
                        disabled={!formulaRows.some((row) => formulaColumnsForRow(row.rowId).length > 0)}
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />Add line to calculation
                      </Button>
                    </div>
                  )}

                  {cellDraft.sourceType === "manual" && (
                    <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
                      <p className="text-xs font-semibold text-slate-700">Enter the amount for each period</p>
                      {workbook.periods.map((period) => (
                        <label key={period.periodId} className="grid grid-cols-[1fr_180px] items-center gap-3 text-xs text-slate-600">
                          <span>{period.label}<span className="ml-1 text-slate-400">({periodText(period)})</span></span>
                          <Input
                            type="number"
                            step="0.01"
                            value={cellDraft.manualValues.find((entry) => entry.periodId === period.periodId)?.amount ?? 0}
                            onChange={(event) => {
                              const manualValues = cellDraft.manualValues.filter((entry) => entry.periodId !== period.periodId);
                              manualValues.push({ periodId: period.periodId, amount: Number(event.target.value) });
                              setCellDraft({ ...cellDraft, manualValues });
                            }}
                            className="h-9 bg-white text-right tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 border-t pt-3">
                    <Button variant="outline" onClick={() => { setEditingCell(null); setCellDraft(null); }}>Cancel</Button>
                    <Button onClick={saveCell} className="bg-emerald-700 text-white hover:bg-emerald-800">Use this amount</Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
          <Dialog open={Boolean(accountBreakdown)} onOpenChange={(open) => { if (!open) setAccountBreakdown(null); }}>
            <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Account balances and sub-heads</DialogTitle>
                <DialogDescription>{accountBreakdown?.title}</DialogDescription>
              </DialogHeader>
              <p className="text-xs leading-relaxed text-slate-600">
                Parent totals include their descendants. “Own balance” shows vouchers posted directly to that parent; child rows are supporting detail and are not added again.
              </p>
              {accountBreakdown && (
                <AccountBreakdownTable
                  roots={accountBreakdown.roots}
                  periods={accountBreakdown.periods}
                />
              )}
            </DialogContent>
          </Dialog>
          <style jsx global>{`@media print { aside, nav, header button, [data-sidebar] { display:none !important; } main { padding:0 !important; background:white !important; } body { background:white !important; } }`}</style>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-3 md:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><Icon className="h-6 w-6" /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Financial workbook</p>
              <h1 className="text-2xl font-bold text-slate-900">{meta.title}</h1>
              <p className="mt-1 text-sm text-slate-500">{meta.description}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {workbookType === "REPORT" && <Button asChild variant="outline"><Link href="/accounts/reports/financial/financial-notes">Notes</Link></Button>}
            {workbookType !== "ANNEXURE" && <Button asChild variant="outline"><Link href="/accounts/reports/financial/annexures">Annexures</Link></Button>}
            <Button variant="outline" size="icon" onClick={() => void loadList()} disabled={loading} aria-label="Refresh worksheets"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
            {workbookType === "ANNEXURE" && <Button variant="outline" onClick={() => openNew("ppe")}>PPE schedule layout</Button>}
            {workbookType === "NOTE" && <Button variant="outline" onClick={() => openNew("costOfSales")}>Cost of Sales layout</Button>}
            {workbookType === "REPORT" && <Button variant="outline" onClick={() => openNew("profitLoss")}>Profit or Loss layout</Button>}
            <Button onClick={() => openNew()} className="bg-emerald-700 text-white hover:bg-emerald-800"><Plus className="mr-2 h-4 w-4" />New {meta.singular}</Button>
          </div>
        </header>

        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
        <div className="grid gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-slate-600 sm:grid-cols-3">
          <p><strong className="text-slate-800">1. Choose a layout</strong><br />Start with a ready-made Cost of Sales, PPE or Profit or Loss worksheet, or create your own.</p>
          <p><strong className="text-slate-800">2. View or edit</strong><br />View opens a read-only copy. Choose Edit only when you want to change the worksheet.</p>
          <p><strong className="text-slate-800">3. Follow the figures</strong><br />Account amounts come from approved vouchers; parent account selections include sub-heads.</p>
        </div>
        <Card className="overflow-hidden border-0 shadow-sm">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center p-12"><Loader2 className="h-5 w-5 animate-spin text-emerald-700" /></div>
            ) : workbooks.length === 0 ? (
              <div className="p-12 text-center">
                <Icon className="mx-auto h-10 w-10 text-slate-300" />
                <h2 className="mt-3 font-semibold text-slate-800">No {meta.title.toLowerCase()} yet</h2>
                <p className="mx-auto mt-1 max-w-xl text-sm text-slate-500">Create a worksheet, add your own headings and lines, then link each amount to account heads, vouchers, another worksheet or a calculation.</p>
                <Button onClick={() => openNew()} className="mt-4 bg-emerald-700 text-white hover:bg-emerald-800"><Plus className="mr-2 h-4 w-4" />Create first {meta.singular}</Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr><th className="px-4 py-3">No.</th><th className="px-4 py-3">Worksheet name</th><th className="px-4 py-3">Periods</th><th className="px-4 py-3">Lines</th><th className="px-4 py-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody>
                    {workbooks.map((item) => (
                      <tr key={item._id} className="border-t hover:bg-emerald-50/40">
                        <td className="whitespace-nowrap px-4 py-3"><Badge variant="outline">{item.workbookNo}</Badge></td>
                        <td className="px-4 py-3 font-medium text-slate-800">{item.title}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{item.periods?.map((period) => period.label).join(" · ")}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{item.columns?.length || 0} amount columns</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Button variant="outline" size="sm" onClick={() => item._id && void openExisting(item._id, "view")}>
                            <Eye className="mr-1.5 h-3.5 w-3.5" />View
                          </Button>
                          <Button variant="ghost" size="sm" className="ml-1" onClick={() => item._id && void openExisting(item._id, "edit")}>
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />Edit
                          </Button>
                          <Button variant="ghost" size="icon" className="ml-1 text-rose-600" onClick={() => void deleteWorkbook(item)} aria-label={`Delete ${item.title}`}><Trash2 className="h-4 w-4" /></Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
