export function replaceWorksheetCell<T extends { columnId: string }>(
  cells: T[],
  cell: T,
): T[] {
  const index = cells.findIndex((item) => item.columnId === cell.columnId);
  if (index < 0) return [...cells, cell];
  return cells.map((item, itemIndex) => (itemIndex === index ? cell : item));
}
