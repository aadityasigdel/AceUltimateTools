export function parsePageRanges(value: string, pageCount: number): number[] {
  const pages = new Set<number>();
  const parts = value.split(',').map((part) => part.trim());
  if (parts.length === 0 || parts.some((part) => !part)) {
    throw new Error('Enter pages as numbers or ranges, for example 1, 3-5.');
  }

  for (const part of parts) {
    const match = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!match) throw new Error('Enter pages as numbers or ranges, for example 1, 3-5.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end > pageCount || start > end) {
      throw new Error(`Page numbers must be between 1 and ${pageCount}.`);
    }
    for (let page = start; page <= end; page += 1) pages.add(page - 1);
  }

  return [...pages];
}

export function parsePageOrder(value: string, pageCount: number): number[] {
  const parts = value.split(',').map((part) => part.trim());
  if (parts.length !== pageCount || parts.some((part) => !/^\d+$/.test(part))) {
    throw new Error(`Enter all ${pageCount} page numbers once, separated by commas.`);
  }
  const order = parts.map((part) => Number(part) - 1);
  if (order.some((page) => page < 0 || page >= pageCount) || new Set(order).size !== pageCount) {
    throw new Error(`The order must contain each page from 1 to ${pageCount} exactly once.`);
  }
  return order;
}
