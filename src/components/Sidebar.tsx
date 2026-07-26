import { BarChart3, ClipboardList, Download, FileUp, LayoutDashboard, ListChecks, type LucideIcon, Settings } from 'lucide-react';
import { pageLabels } from '../constants';
import type { PageId } from '../types';

interface SidebarProps {
  activePage: PageId;
  onPageChange: (page: PageId) => void;
}

const icons: Record<PageId, LucideIcon> = {
  overview: LayoutDashboard,
  tasks: ClipboardList,
  leads: ListChecks,
  import: FileUp,
  export: Download,
  settings: Settings,
  logs: BarChart3,
};

const pages: PageId[] = ['overview', 'tasks', 'leads', 'import', 'export', 'logs', 'settings'];

export function Sidebar({ activePage, onPageChange }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">LR</div>
        <div>
          <strong>Lead Radar</strong>
          <span>Редакционная панель</span>
        </div>
      </div>

      <nav className="nav-list" aria-label="Основное меню">
        {pages.map((page) => {
          const Icon = icons[page];
          return (
            <button
              key={page}
              className={`nav-item ${activePage === page ? 'is-active' : ''}`}
              type="button"
              onClick={() => onPageChange(page)}
            >
              <Icon size={18} />
              <span>{pageLabels[page]}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-note">
        <span>Открытые данные</span>
        <strong>Чистый отбор без спама</strong>
      </div>
    </aside>
  );
}
