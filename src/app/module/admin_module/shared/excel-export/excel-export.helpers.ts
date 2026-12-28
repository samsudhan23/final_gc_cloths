export function excelActiveStatus(isBlocked: unknown): string {
  return isBlocked ? 'Inactive' : 'Active';
}

export function excelUserStatus(isBlocked: unknown): string {
  return isBlocked === false ? 'Active' : 'Inactive';
}

export function excelSizeStock(sizeStock: Array<{ size?: string; stock?: number }> | null | undefined): string {
  if (!Array.isArray(sizeStock) || !sizeStock.length) {
    return '';
  }
  return sizeStock.map((item) => `Size: ${item?.size ?? ''}, Stock: ${item?.stock ?? ''}`).join('; ');
}

export function excelJoin(value: unknown): string {
  if (Array.isArray(value)) {
    return value.filter((item) => item != null && item !== '').join(', ');
  }
  return value == null ? '' : String(value);
}
