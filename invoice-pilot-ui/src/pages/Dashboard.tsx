import { ArrowRight, Building2, FileDown, FileUp, Plus, Trash2, Upload, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { InvoiceStatusBadge, InvoiceTypeBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SkeletonRow } from '@/components/ui/SkeletonRow';
import { useCompanies } from '@/hooks/useCompanies';
import { useDeleteInvoice, useInvoices } from '@/hooks/useInvoices';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';

export function Dashboard() {
  const navigate = useNavigate();
  const { data: companies = [] } = useCompanies();
  const { data: invoices = [], isLoading } = useInvoices();
  const deleteInvoice = useDeleteInvoice();
  const openCompanyModal = useAppStore((s) => s.openCompanyModal);
  const openUploadModal = useAppStore((s) => s.openUploadModal);
  const openDetail = useAppStore((s) => s.openInvoiceDetail);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Дали сте сигурни дека сакате да ја избришете оваа фактура?')) return;
    try {
      await deleteInvoice.mutateAsync(id);
      toast.success('Фактурата е избришана');
    } catch {
      toast.error('Грешка при бришење');
    }
  };

  const incoming = invoices.filter((i) => i.type === 'incoming');
  const outgoing = invoices.filter((i) => i.type === 'outgoing');
  const unpaid = invoices.filter((i) => i.status !== 'paid');

  const recentInvoices = [...invoices]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);

  const companyName = (id: string) => companies.find((c) => c.id === id)?.name ?? '—';

  return (
    <Layout title="Контролна табла" subtitle="Преглед на вашите фактури и активности">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Building2}
          label="Вкупно фирми"
          value={companies.length.toString()}
          tone="blue"
        />
        <StatCard
          icon={FileDown}
          label="Влезни фактури"
          value={incoming.length.toString()}
          tone="violet"
        />
        <StatCard
          icon={FileUp}
          label="Излезни фактури"
          value={outgoing.length.toString()}
          tone="amber"
        />
        <StatCard
          icon={Wallet}
          label="Неплатени"
          value={unpaid.length.toString()}
          tone="red"
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button leftIcon={<Plus size={16} />} onClick={() => openCompanyModal(null)}>
          Додај фирма
        </Button>
        <Button
          variant="secondary"
          leftIcon={<Upload size={16} />}
          onClick={openUploadModal}
        >
          Прикачи фактура
        </Button>
      </div>

      <div className="mt-8 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-slate-900 sm:text-lg">Последни фактури</h2>
            <p className="hidden text-xs text-slate-500 sm:block">Последните 10 внесени фактури</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="flex flex-shrink-0 items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            Сите <ArrowRight size={14} />
          </button>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left text-xs font-medium uppercase tracking-wider text-slate-500">
              <th className="px-6 py-3">Број</th>
              <th className="px-6 py-3">Фирма</th>
              <th className="px-6 py-3">Тип</th>
              <th className="px-6 py-3 text-right">Износ</th>
              <th className="px-6 py-3">Статус</th>
              <th className="px-6 py-3">Датум</th>
              <th className="px-6 py-3 text-right">Акции</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} columns={7} />)
            ) : recentInvoices.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                  Сè уште нема фактури
                </td>
              </tr>
            ) : (
              recentInvoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  onClick={() => openDetail(invoice.id)}
                  className="h-12 cursor-pointer hover:bg-slate-50"
                >
                  <td className="px-6 py-3 font-medium text-slate-900">
                    {invoice.invoiceNumber}
                  </td>
                  <td className="px-6 py-3 text-slate-600">{companyName(invoice.companyId)}</td>
                  <td className="px-6 py-3">
                    <InvoiceTypeBadge type={invoice.type} />
                  </td>
                  <td className="px-6 py-3 text-right font-semibold text-slate-900">
                    {formatCurrency(invoice.totalAmount)}
                  </td>
                  <td className="px-6 py-3">
                    <InvoiceStatusBadge status={invoice.status} />
                  </td>
                  <td className="px-6 py-3 text-slate-600">
                    {formatDate(invoice.invoiceDate)}
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, invoice.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                      aria-label="Избриши"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>
    </Layout>
  );
}

const toneBg: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-600',
  violet: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
};

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: 'blue' | 'violet' | 'amber' | 'red';
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 sm:text-3xl">{value}</p>
        </div>
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg ${toneBg[tone]}`}
        >
          <Icon size={18} />
        </div>
      </div>
    </div>
  );
}
