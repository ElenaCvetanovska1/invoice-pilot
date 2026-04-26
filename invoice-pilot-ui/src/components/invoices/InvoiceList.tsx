import { Download, Eye, FileSpreadsheet, FileCode, FileText, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { InvoiceStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonRow } from '@/components/ui/SkeletonRow';
import { useCompanies } from '@/hooks/useCompanies';
import { useDeleteInvoice, useInvoices } from '@/hooks/useInvoices';
import { useTranslation } from '@/hooks/useTranslation';
import {
  downloadInvoiceFiles,
  exportInvoicesCsv,
  exportInvoicesXml,
} from '@/lib/exportInvoices';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type { Invoice, InvoiceStatus } from '@/types';

interface InvoiceListProps {
  search: string;
  companyFilter: string;
  statusFilter: string;
}

export function InvoiceList({ search, companyFilter, statusFilter }: InvoiceListProps) {
  const { data: invoices = [], isLoading } = useInvoices();
  const { data: companies = [] } = useCompanies();
  const openDetail = useAppStore((s) => s.openInvoiceDetail);
  const deleteInvoice = useDeleteInvoice();
  const { t } = useTranslation();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);

  const getCompanyName = (id: string) =>
    companies.find((c) => c.id === id)?.name ?? '—';

  const filtered = useMemo(
    () =>
      invoices.filter((invoice: Invoice) => {
        if (search && !invoice.invoiceNumber.toLowerCase().includes(search.toLowerCase()))
          return false;
        if (companyFilter && invoice.companyId !== companyFilter) return false;
        if (statusFilter && invoice.status !== (statusFilter as InvoiceStatus)) return false;
        return true;
      }),
    [invoices, search, companyFilter, statusFilter],
  );

  const visibleSelectedCount = useMemo(
    () => filtered.reduce((acc, i) => (selectedIds.has(i.id) ? acc + 1 : acc), 0),
    [filtered, selectedIds],
  );

  const allVisibleSelected = filtered.length > 0 && visibleSelectedCount === filtered.length;
  const someVisibleSelected = visibleSelectedCount > 0 && !allVisibleSelected;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (filtered.length > 0 && filtered.every((i) => next.has(i.id))) {
        for (const i of filtered) next.delete(i.id);
      } else {
        for (const i of filtered) next.add(i.id);
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const selectedInvoices = useMemo(
    () => filtered.filter((i) => selectedIds.has(i.id)),
    [filtered, selectedIds],
  );

  const hasSelection = selectedInvoices.length > 0;
  const selectedCount = selectedInvoices.length;

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm(t('invoiceList.confirmDelete'))) return;
    try {
      await deleteInvoice.mutateAsync(id);
      toast.success(t('invoiceList.deleteSuccess'));
    } catch {
      toast.error(t('invoiceList.deleteError'));
    }
  };

  const handleExportCsv = () => {
    if (!hasSelection) return;
    try {
      exportInvoicesCsv(selectedInvoices);
      toast.success(t('invoiceList.exportSuccess', { count: selectedCount }));
    } catch {
      toast.error(t('invoiceList.exportError'));
    }
  };

  const handleExportXml = () => {
    if (!hasSelection) return;
    try {
      exportInvoicesXml(selectedInvoices);
      toast.success(t('invoiceList.exportSuccess', { count: selectedCount }));
    } catch {
      toast.error(t('invoiceList.exportError'));
    }
  };

  const handleDownloadFiles = async () => {
    if (!hasSelection) return;
    setIsBulkRunning(true);
    try {
      const { downloaded, skipped, failed } = await downloadInvoiceFiles(selectedInvoices);
      if (downloaded > 0 && failed === 0 && skipped === 0) {
        toast.success(t('invoiceList.downloadSuccess', { count: downloaded }));
      } else if (downloaded > 0) {
        toast.success(t('invoiceList.downloadPartial', { downloaded, skipped, failed }));
      } else {
        toast.error(t('invoiceList.downloadNone'));
      }
    } finally {
      setIsBulkRunning(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!hasSelection) return;
    if (!confirm(t('invoiceList.confirmBulkDelete', { count: selectedCount }))) return;
    setIsBulkRunning(true);
    let success = 0;
    let failed = 0;
    for (const inv of selectedInvoices) {
      try {
        await deleteInvoice.mutateAsync(inv.id);
        success += 1;
      } catch {
        failed += 1;
      }
    }
    setIsBulkRunning(false);
    setSelectedIds(new Set());
    if (failed === 0) {
      toast.success(t('invoiceList.bulkDeleteSuccess', { count: success }));
    } else if (success > 0) {
      toast.error(t('invoiceList.bulkDeletePartial', { success, failed }));
    } else {
      toast.error(t('invoiceList.deleteError'));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
        <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-slate-700">
          <input
            ref={headerCheckboxRef}
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleAll}
            disabled={filtered.length === 0 || isBulkRunning}
            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-blue-500"
          />
          {hasSelection ? (
            <span className="font-medium text-slate-900">
              {t('invoiceList.selectedCount', { count: selectedCount })}
            </span>
          ) : (
            <span className="text-slate-600">{t('invoiceList.selectAll')}</span>
          )}
          {hasSelection && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                clearSelection();
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"
            >
              <X size={14} />
              {t('invoiceList.clearSelection')}
            </button>
          )}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={!hasSelection || isBulkRunning}
            leftIcon={<FileSpreadsheet size={14} />}
          >
            {t('invoiceList.exportCsv')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportXml}
            disabled={!hasSelection || isBulkRunning}
            leftIcon={<FileCode size={14} />}
          >
            {t('invoiceList.exportXml')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadFiles}
            disabled={!hasSelection || isBulkRunning}
            leftIcon={<Download size={14} />}
          >
            {t('invoiceList.download')}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={handleBulkDelete}
            disabled={!hasSelection || isBulkRunning}
            leftIcon={<Trash2 size={14} />}
          >
            {t('invoiceList.deleteSelected')}
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px]">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <th className="w-10 px-4 py-3" aria-label={t('invoiceList.selectRow')} />
                <th className="px-4 py-3">{t('invoiceList.number')}</th>
                <th className="px-4 py-3">{t('invoiceList.company')}</th>
                <th className="px-4 py-3">{t('invoiceList.supplier')}</th>
                <th className="px-4 py-3">{t('invoiceList.date')}</th>
                <th className="px-4 py-3 text-right">{t('invoiceList.netAmount')}</th>
                <th className="px-4 py-3 text-right">{t('invoiceList.vat')}</th>
                <th className="px-4 py-3 text-right">{t('invoiceList.total')}</th>
                <th className="px-4 py-3">{t('invoiceList.status')}</th>
                <th className="px-4 py-3 text-right">{t('invoiceList.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} columns={10} />)
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12">
                    <EmptyState
                      icon={FileText}
                      title={t('invoiceList.noResults')}
                      description={t('invoiceList.noResultsDesc')}
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((invoice) => {
                  const isSelected = selectedIds.has(invoice.id);
                  return (
                    <tr
                      key={invoice.id}
                      onClick={() => openDetail(invoice.id)}
                      className={`h-12 cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/50 hover:bg-blue-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={t('invoiceList.selectRow')}
                          checked={isSelected}
                          onChange={() => toggleOne(invoice.id)}
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-blue-500"
                        />
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {invoice.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{getCompanyName(invoice.companyId)}</td>
                      <td className="px-4 py-3 text-slate-600">{invoice.supplier}</td>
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
                            aria-label={t('invoiceList.view')}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDelete(e, invoice.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                            aria-label={t('invoiceList.delete')}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
