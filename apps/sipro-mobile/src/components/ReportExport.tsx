import { useState } from 'react';
import { Download } from 'lucide-react';
import { saveReport } from '../lib/reportFile';
import type { ReportData, ReportFormat } from '../lib/reportFile';
import { MobileDialog } from './MobileDialog';
import { userMessage } from '../lib/errors';

export type ExportRequest = { title: string; filename: string; load: () => Promise<ReportData> };

export function ReportExport({ request, onClose }: { request: ExportRequest; onClose: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ data: ReportData; filename: string } | null>(null);
  async function exportAs(format: ReportFormat) {
    setBusy(true); setError('');
    try {
      const data = await request.load();
      if (!data.rows.length) { setError('No hay registros para exportar.'); return; }
      const saved = await saveReport(request.filename, format, data);
      if (saved) setPreview({ data, filename: `${request.filename}.${format}` });
    } catch (reason) { setError(userMessage(reason)); } finally { setBusy(false); }
  }
  return <MobileDialog title={preview ? 'Vista previa del reporte' : 'Exportar reporte'} onClose={busy ? () => {} : onClose}>
    {preview ? <>
      <p role="status">Archivo guardado · {preview.filename}</p>
      <p className="muted">{preview.data.rows.length} registros. Se muestran hasta 30.</p>
      <div className="preview-table"><table><thead><tr>{preview.data.headers.map((header, i) => <th key={i}>{header}</th>)}</tr></thead>
        <tbody>{preview.data.rows.slice(0, 30).map((row, i) => <tr key={i}>{row.map((value, j) => <td key={j}>{value ?? ''}</td>)}</tr>)}</tbody></table></div>
      <button className="primary" onClick={onClose}>Cerrar vista previa</button>
    </> : <>
      <p>{request.title}</p><p className="muted">Selecciona el formato y luego la ubicación del archivo.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="export-button" disabled={busy} onClick={() => void exportAs('csv')}><Download size={18}/> CSV</button>
        <button className="export-button" disabled={busy} onClick={() => void exportAs('xlsx')}><Download size={18}/> Excel (.xlsx)</button></div>
      {busy && <p role="status">Preparando archivo…</p>}
    </>}
  </MobileDialog>;
}
