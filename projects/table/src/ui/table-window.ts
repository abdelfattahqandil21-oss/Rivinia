export interface TableVirtualization {
  readonly rowHeight: number;
  readonly viewportHeight: number;
  readonly overscan?: number;
}

export function createTableWindow(config: TableVirtualization, total: number, scroll: number) {
  const { rowHeight, viewportHeight, overscan = 3 } = config;
  if (
    !Number.isSafeInteger(rowHeight) ||
    rowHeight < 24 ||
    !Number.isSafeInteger(viewportHeight) ||
    viewportHeight < rowHeight ||
    !Number.isSafeInteger(overscan) ||
    overscan < 0 ||
    !Number.isSafeInteger(total * rowHeight)
  ) {
    throw new Error(
      'Table virtualization requires a whole row height of at least 24px and a fitting viewport.',
    );
  }
  const above = Math.floor(
    Math.min(Math.max(0, scroll - rowHeight), Math.max(0, total * rowHeight - viewportHeight)) /
      rowHeight,
  );
  const start = Math.max(0, above - overscan);
  const end = Math.min(total, above + Math.ceil(viewportHeight / rowHeight) + overscan + 1);
  return {
    rowHeight,
    viewportHeight,
    start,
    end,
    before: start * rowHeight,
    after: (total - end) * rowHeight,
  };
}
