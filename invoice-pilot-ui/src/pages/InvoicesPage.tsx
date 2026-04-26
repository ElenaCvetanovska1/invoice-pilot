import { Search, Upload } from 'lucide-react';
import { useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { InvoiceList } from '@/components/invoices/InvoiceList';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useTranslation } from '@/hooks/useTranslation';
import { useAppStore } from '@/store/appStore';

export function InvoicesPage() {
  const openUploadModal = useAppStore((s) => s.openUploadModal);
  const selectedCompanyId = useAppStore((s) => s.selectedCompanyId);
  const setSelectedCompanyId = useAppStore((s) => s.setSelectedCompanyId);
  const { t } = useTranslation();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: companies = [] } = useCompanies();

  return (
    <Layout title={t('invoices.title')} subtitle={t('invoices.subtitle')}>
      <div className="mb-6 flex items-center justify-end">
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
        search={search}
        companyFilter={selectedCompanyId ?? ''}
        statusFilter={statusFilter}
      />
    </Layout>
  );
}
