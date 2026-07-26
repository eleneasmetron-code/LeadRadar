import { LogOut } from 'lucide-react';
import { pageLabels } from '../constants';
import type { PageId } from '../types';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  activePage: PageId;
  onPageChange: (page: PageId) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function AppShell({ activePage, onPageChange, onLogout, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onPageChange={onPageChange} />
      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="topbar-kicker">Карта возможностей для веб-студии</p>
            <h1>{pageLabels[activePage]}</h1>
          </div>
          <button className="ghost-button" type="button" onClick={onLogout}>
            <LogOut size={18} />
            Выйти
          </button>
        </header>
        {children}
      </main>
    </div>
  );
}
