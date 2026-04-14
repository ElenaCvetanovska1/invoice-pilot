import { Calendar, FileText } from 'lucide-react';
import { InvoiceStatusBadge, InvoiceTypeBadge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type { Invoice } from '@/types';

interface InvoiceCardProps {
  invoice: Invoice;
}

export function InvoiceCard({ invoice }: InvoiceCardProps) {
  const openDetail = useAppStore((s) => s.openInvoiceDetail);

  return (
    <button
      type="button"
      onClick={() => openDetail(invoice.id)}
      className="flex w-full items-start justify-between rounded-lg border border-slate-200 bg-white p-5 text-left transition-shadow hover:shadow-md"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-slate-400" />
          <span className="font-semibold text-slate-900">{invoice.invoiceNumber}</span>
          <InvoiceTypeBadge type={invoice.type} />
        </div>
        <p className="mt-2 truncate text-sm text-slate-600">
          {invoice.type === 'incoming' ? invoice.supplier : invoice.customer}
        </p>
        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Calendar size={12} />
          <span>{formatDate(invoice.invoiceDate)}</span>
        </div>
      </div>
      <div className="flex flex-col items-end gap-2">
        <span className="text-base font-semibold text-slate-900">
          {formatCurrency(invoice.totalAmount)}
        </span>
        <InvoiceStatusBadge status={invoice.status} />
      </div>
    </button>
  );
}
