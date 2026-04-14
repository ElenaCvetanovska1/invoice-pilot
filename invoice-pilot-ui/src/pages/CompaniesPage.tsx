import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { CompanyList } from '@/components/companies/CompanyList';
import { Button } from '@/components/ui/Button';
import { useAppStore } from '@/store/appStore';

export function CompaniesPage() {
  const [search, setSearch] = useState('');
  const openCompanyModal = useAppStore((s) => s.openCompanyModal);

  return (
    <Layout title="Фирми" subtitle="Управувајте со фирмите во вашето портфолио">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm sm:flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пребарај фирма..."
            className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <Button leftIcon={<Plus size={16} />} onClick={() => openCompanyModal(null)}>
          Додај фирма
        </Button>
      </div>

      <CompanyList search={search} />
    </Layout>
  );
}
