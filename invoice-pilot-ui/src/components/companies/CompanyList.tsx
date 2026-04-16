import { Building2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/SkeletonRow';
import { useCompanies } from '@/hooks/useCompanies';
import { useTranslation } from '@/hooks/useTranslation';
import type { Company } from '@/types';
import { CompanyCard } from './CompanyCard';

interface CompanyListProps {
  search: string;
}

export function CompanyList({ search }: CompanyListProps) {
  const { data: companies = [], isLoading } = useCompanies();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  const filtered = companies.filter((company: Company) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      company.name.toLowerCase().includes(q) ||
      company.taxId.toLowerCase().includes(q) ||
      company.city.toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title={t('companies.noResults')}
        description={t('companies.noResultsDesc')}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {filtered.map((company) => (
        <CompanyCard key={company.id} company={company} />
      ))}
    </div>
  );
}
