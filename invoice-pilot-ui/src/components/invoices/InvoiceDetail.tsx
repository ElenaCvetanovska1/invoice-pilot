import { Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { InvoiceStatusBadge, InvoiceTypeBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useInvoice, useProcessInvoice } from '@/hooks/useInvoices';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import { AccountingEntries } from './AccountingEntries';

export function InvoiceDetail() {
  const invoiceId = useAppStore((s) => s.detailInvoiceId);
  const close = useAppStore((s) => s.closeInvoiceDetail);
  const { data: invoice } = useInvoice(invoiceId);
  const { data: companies = [] } = useCompanies();
  const processMutation = useProcessInvoice();

  if (!invoiceId) return null;

  const company = companies.find((c) => c.id === invoice?.companyId);

  const handleProcess = async () => {
    if (!invoice) return;
    try {
      await processMutation.mutateAsync(invoice.id);
      toast.success('Фактурата е успешно обработена');
    } catch {
      toast.error('Грешка при обработка на фактурата');
    }
  };

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={close} />
      <aside className="absolute right-0 top-0 flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl ring-1 ring-slate-200 sm:w-[480px]">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold text-slate-900">
                {invoice?.invoiceNumber ?? '...'}
              </h2>
              {invoice && <InvoiceStatusBadge status={invoice.status} />}
            </div>
            {invoice && (
              <div className="mt-1">
                <InvoiceTypeBadge type={invoice.type} />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={close}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Затвори"
          >
            <X size={18} />
          </button>
        </div>

        {invoice && (
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <section>
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Информации</h3>
              <dl className="space-y-2 text-sm">
                <Row label="Фирма" value={company?.name ?? '—'} />
                <Row label="Добавувач" value={invoice.supplier} />
                {invoice.supplierTaxId && (
                  <Row label="ЕДБ на добавувач" value={invoice.supplierTaxId} />
                )}
                <Row label="Купувач" value={invoice.customer} />
                <Row label="Датум на фактура" value={formatDate(invoice.invoiceDate)} />
                <Row label="Рок за плаќање" value={formatDate(invoice.dueDate)} />
                {invoice.supplierBankAccount && (
                  <Row label="Жиро-сметка" value={invoice.supplierBankAccount} />
                )}
                {invoice.paymentMethod && (
                  <Row label="Начин на плаќање" value={invoice.paymentMethod} />
                )}
                <Row label="Валута" value={invoice.currency || 'MKD'} />
                <Row label="Нето износ" value={formatCurrency(invoice.netAmount)} />
                <Row label="ДДВ" value={`${formatCurrency(invoice.vatAmount)} (${invoice.vatRate}%)`} />
                <Row
                  label="Вкупно"
                  value={formatCurrency(invoice.totalAmount)}
                  emphasis
                />
              </dl>
            </section>

            {invoice.items.length > 0 && (
              <section className="mt-6">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Ставки</h3>
                <div className="overflow-hidden rounded-md border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left">Опис</th>
                        <th className="px-3 py-2 text-right">Кол.</th>
                        <th className="px-3 py-2 text-right">Цена</th>
                        <th className="px-3 py-2 text-right">Вкупно</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 text-slate-700">{item.description}</td>
                          <td className="px-3 py-2 text-right text-slate-600">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-600">
                            {formatCurrency(item.priceExVat)}
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-slate-900">
                            {formatCurrency(item.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="mt-6">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Контирање</h3>
              {invoice.journalEntry ? (
                <AccountingEntries entry={invoice.journalEntry} />
              ) : (
                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                  Фактурата сè уште не е обработена.
                </div>
              )}
            </section>
          </div>
        )}

        <div className="border-t border-slate-200 px-4 py-4 sm:px-6">
          <Button
            className="w-full"
            leftIcon={<Sparkles size={16} />}
            onClick={handleProcess}
            disabled={processMutation.isPending}
          >
            Обработи фактура
          </Button>
        </div>
      </aside>
    </div>
  );
}

function Row({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd
        className={`text-right text-sm ${
          emphasis ? 'font-semibold text-slate-900' : 'text-slate-700'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
