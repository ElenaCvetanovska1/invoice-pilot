import { Bell, Globe, Menu, Search } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';
import { useAppStore } from '@/store/appStore';

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const openMobileSidebar = useAppStore((s) => s.openMobileSidebar);
  const { t, locale, setLocale } = useTranslation();

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={openMobileSidebar}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
          aria-label={t('header.openMenu')}
        >
          <Menu size={20} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-slate-900 sm:text-2xl">{title}</h1>
          {subtitle && <p className="hidden text-xs text-slate-500 sm:block">{subtitle}</p>}
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative hidden md:block">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder={t('header.search')}
            className="h-10 w-48 rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-700 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 lg:w-64"
          />
        </div>
        <button
          type="button"
          onClick={() => setLocale(locale === 'mk' ? 'en' : 'mk')}
          className="flex h-10 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          title={locale === 'mk' ? 'Switch to English' : 'Префрли на македонски'}
        >
          <Globe size={16} />
          <span className="hidden sm:inline">{locale === 'mk' ? 'EN' : 'МК'}</span>
        </button>
        <button
          type="button"
          className="relative hidden h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 sm:flex"
          aria-label={t('header.notifications')}
        >
          <Bell size={18} />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-blue-500" />
        </button>
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-500 text-sm font-semibold text-white">
          АЈ
        </div>
      </div>
    </header>
  );
}
