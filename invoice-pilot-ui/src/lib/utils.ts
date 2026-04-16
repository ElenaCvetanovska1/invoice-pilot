import type { BusinessType, InvoiceStatus, InvoiceType } from '@/types';
import { t } from '@/lib/i18n';

export function formatCurrency(amount: number): string {
  const formatted = new Intl.NumberFormat('mk-MK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted} ден.`;
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
}

const statusKeys: Record<InvoiceStatus, 'invoiceStatus.unprocessed' | 'invoiceStatus.processed' | 'invoiceStatus.paid'> = {
  unprocessed: 'invoiceStatus.unprocessed',
  processed: 'invoiceStatus.processed',
  paid: 'invoiceStatus.paid',
};

export function getInvoiceStatusLabel(status: InvoiceStatus): string {
  return t(statusKeys[status] ?? status);
}

export function getInvoiceTypeLabel(type: InvoiceType): string {
  return t(type === 'incoming' ? 'invoiceType.incoming' : 'invoiceType.outgoing');
}

const businessKeys: Record<BusinessType, 'businessType.trade' | 'businessType.services' | 'businessType.production' | 'businessType.agriculture' | 'businessType.other'> = {
  trade: 'businessType.trade',
  services: 'businessType.services',
  production: 'businessType.production',
  agriculture: 'businessType.agriculture',
  other: 'businessType.other',
};

export function getBusinessTypeLabel(type: BusinessType): string {
  return t(businessKeys[type] ?? type);
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(' ');
}
