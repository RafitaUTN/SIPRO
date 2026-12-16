import { Capacitor, registerPlugin } from '@capacitor/core';
import { createReportFile } from './reportData';
import type { ReportData, ReportFormat } from './reportData';
export type { ReportData, ReportFormat } from './reportData';

const reportFile = registerPlugin<{
  save(options: { filename: string; mimeType: string; content: string; base64: boolean }): Promise<{ saved: boolean }>;
}>('ReportFile');

export async function saveReport(name: string, format: ReportFormat, data: ReportData) {
  const filename = `${name}.${format}`;
  const mimeType = format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const content = createReportFile(format, data);
  if (Capacitor.isNativePlatform()) {
    let encoded: string;
    if (typeof content === 'string') encoded = content;
    else { let binary = ''; for (let i = 0; i < content.length; i += 8192) binary += String.fromCharCode(...content.subarray(i, i + 8192)); encoded = btoa(binary); }
    return (await reportFile.save({ filename, mimeType, content: encoded, base64: typeof content !== 'string' })).saved;
  }
  const blobContent = typeof content === 'string' ? content : new Uint8Array(content).buffer;
  const url = URL.createObjectURL(new Blob([blobContent], { type: mimeType }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
