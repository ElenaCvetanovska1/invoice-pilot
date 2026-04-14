import type { BusinessType, InvoiceStatus, InvoiceType } from '@/types';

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

export function getInvoiceStatusLabel(status: InvoiceStatus): string {
  switch (status) {
    case 'unprocessed':
      return 'Необработена';
    case 'processed':
      return 'Обработена';
    case 'paid':
      return 'Платена';
    default:
      return status;
  }
}

export function getInvoiceTypeLabel(type: InvoiceType): string {
  return type === 'incoming' ? 'Влезна' : 'Излезна';
}

export function getBusinessTypeLabel(type: BusinessType): string {
  switch (type) {
    case 'trade':
      return 'Трговија';
    case 'services':
      return 'Услуги';
    case 'production':
      return 'Производство';
    case 'agriculture':
      return 'Земјоделство';
    case 'other':
      return 'Друго';
    default:
      return type;
  }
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
