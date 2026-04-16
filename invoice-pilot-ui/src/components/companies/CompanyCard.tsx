import { Building2, FileText, MapPin, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { BusinessTypeBadge } from '@/components/ui/Badge';
import { useInvoices } from '@/hooks/useInvoices';
import { useTranslation } from '@/hooks/useTranslation';
import { getInitials } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type { Company } from '@/types';

interface CompanyCardProps {
  company: Company;
}

export function CompanyCard({ company }: CompanyCardProps) {
  const openCompanyModal = useAppStore((s) => s.openCompanyModal);
  const setSelectedCompanyId = useAppStore((s) => s.setSelectedCompanyId);
  const navigate = useNavigate();
  const { data: invoices = [] } = useInvoices({ companyId: company.id });
  const { t } = useTranslation();

  const handleViewInvoices = () => {
    setSelectedCompanyId(company.id);
    navigate('/invoices');
  };

  return (
    <div className="group rounded-lg border border-slate-200 bg-white p-6 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-600">
          {getInitials(company.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-slate-900">{company.name}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{t('companies.taxId')}: {company.taxId}</p>
        </div>
      </div>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <MapPin size={14} className="text-slate-400" />
          <span>{company.city}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Building2 size={14} className="text-slate-400" />
          <BusinessTypeBadge type={company.businessType} />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <FileText size={14} className="text-slate-400" />
          <span>{invoices.length} {t('companies.invoicesCount')}</span>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Pencil size={14} />}
          onClick={() => openCompanyModal(company.id)}
        >
          {t('companies.edit')}
        </Button>
        <Button variant="ghost" size="sm" onClick={handleViewInvoices}>
          {t('companies.invoices')}
        </Button>
      </div>
    </div>
  );
}
