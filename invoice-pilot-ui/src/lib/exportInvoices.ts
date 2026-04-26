import type { Invoice } from '@/types';

const CSV_HEADERS = [
  'invoiceNumber',
  'status',
  'companyId',
  'supplier',
  'customer',
  'invoiceDate',
  'dueDate',
  'currency',
  'netAmount',
  'vatAmount',
  'vatRate',
  'totalAmount',
  'paymentMethod',
  'supplierTaxId',
  'supplierBankAccount',
  'fileUrl',
  'notes',
] as const;

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function invoicesToCsv(invoices: Invoice[]): string {
  const rows = [CSV_HEADERS.join(',')];
  for (const inv of invoices) {
    rows.push(
      CSV_HEADERS.map((h) => csvEscape((inv as unknown as Record<string, unknown>)[h])).join(','),
    );
  }
  // Prepend BOM for Excel UTF-8 compatibility.
  return `﻿${rows.join('\r\n')}`;
}

function xmlEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function objectToXml(obj: unknown, indent: string): string {
  if (obj === null || obj === undefined) return '';
  if (Array.isArray(obj)) {
    return obj
      .map((item) => `${indent}<item>\n${objectToXml(item, indent + '  ')}\n${indent}</item>`)
      .join('\n');
  }
  if (typeof obj === 'object') {
    return Object.entries(obj as Record<string, unknown>)
      .map(([k, v]) => {
        if (v === null || v === undefined) return `${indent}<${k} />`;
        if (typeof v === 'object') {
          return `${indent}<${k}>\n${objectToXml(v, indent + '  ')}\n${indent}</${k}>`;
        }
        return `${indent}<${k}>${xmlEscape(v)}</${k}>`;
      })
      .join('\n');
  }
  return `${indent}${xmlEscape(obj)}`;
}

export function invoicesToXml(invoices: Invoice[]): string {
  const body = invoices
    .map((inv) => `  <invoice>\n${objectToXml(inv, '    ')}\n  </invoice>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<invoices count="${invoices.length}">\n${body}\n</invoices>`;
}

export function triggerDownload(content: BlobPart, filename: string, mimeType: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

export function exportInvoicesCsv(invoices: Invoice[]) {
  triggerDownload(invoicesToCsv(invoices), `invoices-${timestamp()}.csv`, 'text/csv;charset=utf-8');
}

export function exportInvoicesXml(invoices: Invoice[]) {
  triggerDownload(invoicesToXml(invoices), `invoices-${timestamp()}.xml`, 'application/xml;charset=utf-8');
}

function resolveFileUrl(fileUrl: string): string {
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
  const path = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
  return `${base}${path}`;
}

export interface DownloadFilesResult {
  downloaded: number;
  skipped: number;
  failed: number;
}

export async function downloadInvoiceFiles(invoices: Invoice[]): Promise<DownloadFilesResult> {
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  for (const inv of invoices) {
    if (!inv.fileUrl) {
      skipped += 1;
      continue;
    }
    try {
      const res = await fetch(resolveFileUrl(inv.fileUrl));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const ext = inv.fileUrl.split('.').pop() ?? 'pdf';
      const safeNumber = (inv.invoiceNumber || inv.id).replace(/[^a-zA-Z0-9._-]/g, '_');
      triggerDownload(blob, `${safeNumber}.${ext}`, blob.type);
      downloaded += 1;
      // Small delay so the browser does not coalesce/throttle simultaneous downloads.
      await new Promise((r) => setTimeout(r, 250));
    } catch {
      failed += 1;
    }
  }
  return { downloaded, skipped, failed };
}
