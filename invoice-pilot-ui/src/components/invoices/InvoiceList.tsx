import { Eye, FileText, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { InvoiceStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonRow } from '@/components/ui/SkeletonRow';
import { useCompanies } from '@/hooks/useCompanies';
import { useDeleteInvoice, useInvoices } from '@/hooks/useInvoices';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type { Invoice, InvoiceStatus, InvoiceType } from '@/types';

interface InvoiceListProps {
  type: InvoiceType;
  search: string;
  companyFilter: string;
  statusFilter: string;
}

export function InvoiceList({ type, search, companyFilter, statusFilter }: InvoiceListProps) {
  const { data: invoices = [], isLoading } = useInvoices({ type });
  const { data: companies = [] } = useCompanies();
  const openDetail = useAppStore((s) => s.openInvoiceDetail);
  const deleteInvoice = useDeleteInvoice();

  const getCompanyName = (id: string) =>
    companies.find((c) => c.id === id)?.name ?? '—';

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Дали сте сигурни дека сакате да ја избришете оваа фактура?')) return;
    try {
      await deleteInvoice.mutateAsync(id);
      toast.success('Фактурата е избришана');
    } catch {
      toast.error('Настана грешка при бришење');
    }
  };

  const filtered = invoices.filter((invoice: Invoice) => {
    if (search && !invoice.invoiceNumber.toLowerCase().includes(search.toLowerCase()))
      return false;
    if (companyFilter && invoice.companyId !== companyFilter) return false;
    if (statusFilter && invoice.status !== (statusFilter as InvoiceStatus)) return false;
    return true;
  });

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="overflow-x-auto">
      <table className="w-full min-w-[900px]">
        <thead className="bg-slate-50">
          <tr className="text-left text-xs font-medium uppercase tracking-wider text-slate-500">
            <th className="px-4 py-3">Број</th>
            <th className="px-4 py-3">Фирма</th>
            <th className="px-4 py-3">
              {type === 'incoming' ? 'Добавувач' : 'Купувач'}
            </th>
            <th className="px-4 py-3">Датум</th>
            <th className="px-4 py-3 text-right">Износ</th>
            <th className="px-4 py-3 text-right">ДДВ</th>
            <th className="px-4 py-3 text-right">Вкупно</th>
            <th className="px-4 py-3">Статус</th>
            <th className="px-4 py-3 text-right">Акции</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} columns={9} />)
          ) : filtered.length === 0 ? (
            <tr>
              <td colSpan={9} className="px-4 py-12">
                <EmptyState
                  icon={FileText}
                  title="Нема пронајдени фактури"
                  description="Прикачете нова фактура за да почнете."
                />
              </td>
            </tr>
          ) : (
            filtered.map((invoice) => (
              <tr
                key={invoice.id}
                onClick={() => openDetail(invoice.id)}
                className="h-12 cursor-pointer transition-colors hover:bg-slate-50"
              >
                <td className="px-4 py-3 font-medium text-slate-900">
                  {invoice.invoiceNumber}
                </td>
                <td className="px-4 py-3 text-slate-600">{getCompanyName(invoice.companyId)}</td>
                <td className="px-4 py-3 text-slate-600">
                  {type === 'incoming' ? invoice.supplier : invoice.customer}
                </td>
                <td className="px-4 py-3 text-slate-600">{formatDate(invoice.invoiceDate)}</td>
                <td className="px-4 py-3 text-right text-slate-600">
                  {formatCurrency(invoice.netAmount)}
                </td>
                <td className="px-4 py-3 text-right text-slate-600">
                  {formatCurrency(invoice.vatAmount)}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900">
                  {formatCurrency(invoice.totalAmount)}
                </td>
                <td className="px-4 py-3">
                  <InvoiceStatusBadge status={invoice.status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(invoice.id);
                      }}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label="Прегледај"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, invoice.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                      aria-label="Избриши"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}
