type Period = { periodId: string; label: string; start: string; end: string; isComparative?: boolean };
function nextYear(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error("Enter valid dates before preparing a new year.");
  const year = Number(match[1]) + 1;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${match[2]}-${String(Math.min(day, maxDay)).padStart(2, "0")}`;
}

export function nextYearPeriod(periods: Period[], periodId: string): Period {
  const current = periods[0];
  if (!current) throw new Error("Add a current period before preparing a new year.");
  const start = nextYear(current.start);
  const end = nextYear(current.end);
  if (periods.some((period) => period.start <= end && period.end >= start)) {
    throw new Error("The new year overlaps an existing period. Check the worksheet dates.");
  }
  return { periodId, label: "Current period", start, end, isComparative: false };
}

export function prepareNextYear(workbook: Workbook, periodId: string): Workbook {
  const period = nextYearPeriod(workbook.periods, periodId);
  return {
    ...workbook,
    _id: undefined,
    workbookNo: undefined,
    periods: [period, ...workbook.periods.map((item) => ({ ...item, isComparative: true }))],
    rows: workbook.rows.map(stripComputedRow).map((row) => ({
      ...row,
      cells: row.cells.map((cell) => cell.sourceType === "manual"
        ? { ...cell, manualValues: [...(cell.manualValues || []), { periodId, amount: 0 }] }
        : cell),
    })),
  };
}
import type { Workbook } from "./FinancialWorkbookManager";
import { stripComputedRow } from "./worksheetCells";

