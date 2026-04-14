import { Building2, FileText, LayoutDashboard, Settings, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';

const navItems = [
  { to: '/', label: 'Контролна табла', icon: LayoutDashboard, end: true },
  { to: '/companies', label: 'Фирми', icon: Building2 },
  { to: '/invoices', label: 'Фактури', icon: FileText },
];

export function Sidebar() {
  const isOpen = useAppStore((s) => s.isMobileSidebarOpen);
  const close = useAppStore((s) => s.closeMobileSidebar);
  const location = useLocation();

  useEffect(() => {
    close();
  }, [location.pathname, close]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={close}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          'fixed left-0 top-0 z-50 flex h-screen w-60 flex-col bg-slate-900 text-slate-400 transition-transform duration-200 ease-out',
          'lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-800 px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-500 text-white">
              <Sparkles size={16} />
            </div>
            <span className="text-base font-semibold text-white">InvoicePilot</span>
          </div>
          <button
            type="button"
            onClick={close}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Затвори мени"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute left-0 top-1.5 h-6 w-0.5 rounded-r bg-blue-500" />
                        )}
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-slate-800 px-3 py-4">
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-white"
          >
            <Settings size={18} />
            <span>Поставки</span>
          </button>
        </div>
      </aside>
    </>
  );
}
