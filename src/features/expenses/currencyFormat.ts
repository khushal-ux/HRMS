const originalFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const inrFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export function originalAmount(amount: number): string {
  return Number.isFinite(Number(amount)) ? originalFormat.format(Number(amount)) : '—';
}

export function inrAmount(amount: number): string {
  return Number.isFinite(Number(amount)) ? inrFormat.format(Number(amount)) : '—';
}
