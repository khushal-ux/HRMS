import { ASSET_CATEGORIES, type AssetCategory, type AssetCondition, type AssetInput, type ManualAssetStatus } from './types';

export interface AssetCsvRow {
  rowNumber: number;
  values: Record<string, string>;
  cells: string[];
  input?: AssetInput;
  error?: string;
}

export interface AssetCsvParseResult {
  headers: string[];
  rows: AssetCsvRow[];
  skippedCount: number;
}

export interface AssetImportError {
  rowNumber: number;
  reason: string;
}

export interface AssetImportSummary {
  importedCount: number;
  skippedCount: number;
  errors: AssetImportError[];
}

function parseRecords(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += char;
  }

  if (quoted) throw new Error('The CSV contains an unclosed quoted field.');
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

const headerKey = (value: string) => value.replace(/^\uFEFF/, '').trim().replace(/[\s-]+/g, '_').toLowerCase();
const aliases: Record<string, string> = {
  asset_code: 'asset_tag', assettag: 'asset_tag', asset_name: 'name', assetname: 'name',
  asset_type: 'category', assettype: 'category', serial_number: 'serialnumber', serial: 'serialnumber',
  purchase_date: 'purchasedate', purchase_cost: 'purchasecost', warranty_until: 'warrantyuntil',
};

function realDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function toAssetInput(values: Record<string, string>): { input?: AssetInput; error?: string } {
  const get = (key: string) => values[key]?.trim() ?? '';
  const tag = get('asset_tag');
  const name = get('name');
  const category = get('category');
  const serialNumber = get('serialnumber');
  const purchaseDate = get('purchasedate');
  const purchaseCost = Number(get('purchasecost'));
  if (!tag || !name || !category || !serialNumber || !purchaseDate || !get('purchasecost')) {
    return { error: 'Required columns: assetTag, name, category, serialNumber, purchaseDate, purchaseCost.' };
  }
  if (!ASSET_CATEGORIES.includes(category as AssetCategory)) return { error: `Unknown category "${category}".` };
  if (!realDate(purchaseDate)) return { error: 'purchaseDate must be a real date in YYYY-MM-DD format.' };
  if (!Number.isFinite(purchaseCost) || purchaseCost < 0) return { error: 'purchaseCost must be zero or greater.' };
  const warrantyUntil = get('warrantyuntil');
  if (warrantyUntil && !realDate(warrantyUntil)) return { error: 'warrantyUntil must be blank or a real YYYY-MM-DD date.' };
  if (warrantyUntil && warrantyUntil < purchaseDate) return { error: 'warrantyUntil cannot be before purchaseDate.' };
  const conditionText = get('condition') || 'Good';
  const conditions: AssetCondition[] = ['New', 'Good', 'Fair', 'Poor'];
  if (!conditions.includes(conditionText as AssetCondition)) return { error: `Unknown condition "${conditionText}".` };
  const statusText = get('status') || 'Available';
  const statuses: ManualAssetStatus[] = ['Available', 'Under Repair', 'Retired'];
  if (!statuses.includes(statusText as ManualAssetStatus)) return { error: `Unknown import status "${statusText}".` };

  return { input: {
    assetTag: tag, name, category: category as AssetCategory,
    brand: get('brand'), model: get('model'), serialNumber, purchaseDate, purchaseCost,
    warrantyUntil, condition: conditionText as AssetCondition, status: statusText as ManualAssetStatus,
    notes: get('notes'),
  } };
}

export function parseAssetCsv(text: string): AssetCsvParseResult {
  const records = parseRecords(text);
  const headerRow = records.shift();
  if (!headerRow?.length) throw new Error('The CSV is empty. Add a header row and at least one asset.');
  const headers = headerRow.map((header) => header.trim());
  const normalizedHeaders = headers.map((header) => aliases[headerKey(header)] ?? headerKey(header));
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new Error('The CSV contains duplicate column headers.');
  const required = ['asset_tag', 'name', 'category', 'serialnumber', 'purchasedate', 'purchasecost'];
  const missing = required.filter((header) => !normalizedHeaders.includes(header));
  if (missing.length) throw new Error(`Missing required columns: ${missing.join(', ')}.`);

  let skippedCount = 0;
  const rows: AssetCsvRow[] = [];
  records.forEach((record, index) => {
    if (record.every((cell) => !cell.trim())) { skippedCount += 1; return; }
    const values: Record<string, string> = {};
    normalizedHeaders.forEach((header, column) => { values[header] = (record[column] ?? '').trim(); });
    const parsed = toAssetInput(values);
    rows.push({ rowNumber: index + 2, values, cells: normalizedHeaders.map((header) => values[header] ?? ''), ...parsed });
  });
  return { headers, rows, skippedCount };
}
