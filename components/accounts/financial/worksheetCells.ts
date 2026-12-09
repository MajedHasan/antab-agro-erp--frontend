export function replaceWorksheetCell<T extends { columnId: string }>(
  cells: T[],
  cell: T,
): T[] {
  const index = cells.findIndex((item) => item.columnId === cell.columnId);
  if (index < 0) return [...cells, cell];
  return cells.map((item, itemIndex) => (itemIndex === index ? cell : item));
}

export function stripComputedRow<T extends { values?: unknown; accountBreakdown?: unknown; adjustmentBreakdown?: unknown }>(
  row: T,
): Omit<T, "values" | "accountBreakdown" | "adjustmentBreakdown"> {
  const { values, accountBreakdown, adjustmentBreakdown, ...configuration } = row;
  return configuration;
}
