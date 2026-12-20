import { useRef, useState, type DragEvent } from 'react';
import ModalShell from './ModalShell';
import { parseAssetCsv, type AssetCsvParseResult, type AssetCsvRow, type AssetImportSummary } from '../csvImport';

interface AssetCsvImportModalProps {
  onImport: (file: File, rows: AssetCsvRow[]) => Promise<AssetImportSummary>;
  onClose: () => void;
}

export default function AssetCsvImportModal({ onImport, onClose }: AssetCsvImportModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<AssetCsvParseResult | null>(null);
  const [parseError, setParseError] = useState('');
  const [summary, setSummary] = useState<AssetImportSummary | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  async function selectFile(next: File | undefined) {
    setFile(null); setParsed(null); setSummary(null); setParseError('');
    if (!next) return;
    if (!next.name.toLowerCase().endsWith('.csv')) { setParseError('Choose a .csv file.'); return; }
    try {
      const text = await next.text();
      setParsed(parseAssetCsv(text));
      setFile(next);
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'Unable to parse this CSV file.');
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false);
    void selectFile(event.dataTransfer.files[0]);
  }

  async function confirmImport() {
    if (!file || !parsed) return;
    setBusy(true); setParseError('');
    try {
      const result = await onImport(file, parsed.rows);
      setSummary({ ...result, skippedCount: result.skippedCount + parsed.skippedCount });
    }
    catch (error) { setParseError(error instanceof Error ? error.message : 'CSV import failed.'); }
    finally { setBusy(false); }
  }

  const preview = parsed?.rows.slice(0, 5) ?? [];
  return <ModalShell title={summary ? 'Import results' : 'Import assets from CSV'} titleId="asset-csv-import-title" onClose={onClose} widthClass="max-w-5xl">
    {summary ? <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-emerald-50 p-4"><p className="text-sm font-medium text-emerald-800">Imported</p><p className="mt-1 text-2xl font-bold text-emerald-700">{summary.importedCount}</p></div>
        <div className="rounded-lg bg-amber-50 p-4"><p className="text-sm font-medium text-amber-800">Skipped</p><p className="mt-1 text-2xl font-bold text-amber-700">{summary.skippedCount}</p></div>
      </div>
      {summary.errors.length > 0 && <div><h3 className="mb-2 text-sm font-semibold text-slate-900">Rows with errors</h3><div className="max-h-64 overflow-auto rounded-lg border border-slate-200"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Row number</th><th className="px-3 py-2">Reason</th></tr></thead><tbody className="divide-y divide-slate-100">{summary.errors.map((error, index) => <tr key={`${error.rowNumber}-${index}`}><td className="px-3 py-2">{error.rowNumber || '—'}</td><td className="px-3 py-2">{error.reason}</td></tr>)}</tbody></table></div></div>}
      <div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Done</button></div>
    </div> : <div className="space-y-4">
      <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop} className={`rounded-xl border-2 border-dashed p-7 text-center transition ${dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-slate-50'}`}>
        <p className="font-medium text-slate-800">Drop a CSV file here</p><p className="mt-1 text-sm text-slate-500">or</p>
        <button type="button" onClick={() => inputRef.current?.click()} className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700">Choose CSV file</button>
        <input ref={inputRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => void selectFile(event.target.files?.[0])} />
        {file && <p className="mt-3 text-sm text-slate-600">Selected: <span className="font-medium">{file.name}</span></p>}
      </div>
      <p className="text-xs text-slate-500">Required columns: assetTag, name, category, serialNumber, purchaseDate, purchaseCost. Optional: brand, model, warrantyUntil, condition, status, notes. Dates use YYYY-MM-DD.</p>
      {parseError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{parseError}</p>}
      {parsed && <div><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-slate-900">Preview (first {preview.length} of {parsed.rows.length} data rows)</h3>{parsed.skippedCount > 0 && <span className="text-xs text-amber-700">{parsed.skippedCount} blank row(s) will be skipped</span>}</div>
        <div className="max-h-72 overflow-auto rounded-lg border border-slate-200"><table className="w-full min-w-max text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-500"><tr><th className="px-2 py-2">Row</th>{parsed.headers.map((header, index) => <th key={`${header}-${index}`} className="px-2 py-2">{header}</th>)}<th className="px-2 py-2">Validation</th></tr></thead><tbody className="divide-y divide-slate-100">{preview.map((row) => <tr key={row.rowNumber}><td className="px-2 py-2">{row.rowNumber}</td>{row.cells.map((cell, index) => <td key={`${row.rowNumber}-${index}`} className="max-w-48 truncate px-2 py-2" title={cell}>{cell || '—'}</td>)}<td className={`px-2 py-2 ${row.error ? 'text-rose-700' : 'text-emerald-700'}`}>{row.error ?? 'Ready'}</td></tr>)}</tbody></table></div>
      </div>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button><button type="button" disabled={!file || !parsed || busy || parsed.rows.length === 0} onClick={() => void confirmImport()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Importing...' : 'Confirm Import'}</button></div>
    </div>}
  </ModalShell>;
}
