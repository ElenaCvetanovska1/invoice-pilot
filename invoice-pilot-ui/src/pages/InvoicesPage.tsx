import { Search, Upload } from 'lucide-react';
import { useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { InvoiceList } from '@/components/invoices/InvoiceList';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useInvoices } from '@/hooks/useInvoices';
import { useTranslation } from '@/hooks/useTranslation';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type { InvoiceType } from '@/types';

export function InvoicesPage() {
  const activeTab = useAppStore((s) => s.activeInvoiceTab);
  const setActiveTab = useAppStore((s) => s.setActiveInvoiceTab);
  const openUploadModal = useAppStore((s) => s.openUploadModal);
  const selectedCompanyId = useAppStore((s) => s.selectedCompanyId);
  const setSelectedCompanyId = useAppStore((s) => s.setSelectedCompanyId);
  const { t } = useTranslation();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: allInvoices = [] } = useInvoices();
  const { data: companies = [] } = useCompanies();

  const incomingCount = allInvoices.filter((i) => i.type === 'incoming').length;
  const outgoingCount = allInvoices.filter((i) => i.type === 'outgoing').length;

  const tabs: { value: InvoiceType; label: string; count: number }[] = [
    { value: 'incoming', label: t('invoices.incoming'), count: incomingCount },
    { value: 'outgoing', label: t('invoices.outgoing'), count: outgoingCount },
  ];

  return (
    <Layout title={t('invoices.title')} subtitle={t('invoices.subtitle')}>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={cn(
                'flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
                activeTab === tab.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              )}
            >
              {tab.label}
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-semibold',
                  activeTab === tab.value
                    ? 'bg-blue-50 text-blue-600'
                    : 'bg-slate-200 text-slate-600'
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <Button leftIcon={<Upload size={16} />} onClick={openUploadModal}>
          {t('invoices.upload')}
        </Button>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
        <div className="relative sm:col-span-2 lg:max-w-xs lg:flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('invoices.searchByNumber')}
            className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <select
          value={selectedCompanyId ?? ''}
          onChange={(e) => setSelectedCompanyId(e.target.value || null)}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="">{t('invoices.allCompanies')}</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="">{t('invoices.allStatuses')}</option>
          <option value="unprocessed">{t('invoiceStatus.unprocessed')}</option>
          <option value="processed">{t('invoiceStatus.processed')}</option>
          <option value="paid">{t('invoiceStatus.paid')}</option>
        </select>
      </div>

      <InvoiceList
        type={activeTab}
        search={search}
        companyFilter={selectedCompanyId ?? ''}
        statusFilter={statusFilter}
      />
    </Layout>
  );
}
