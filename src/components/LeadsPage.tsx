import { useEffect } from 'react';
import type { Lead, LeadFilters } from '../types';
import { LeadDetails } from './LeadDetails';
import { LeadTable } from './LeadTable';

interface LeadsPageProps {
  leads: Lead[];
  filteredLeads: Lead[];
  taskOptions: Array<{ id: string; title: string; count: number }>;
  selectedTaskId: string;
  filters: LeadFilters;
  selectedIds: string[];
  selectedLead: Lead | null;
  sortKey: keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>;
  sortDirection: 'asc' | 'desc';
  onFiltersChange: (filters: LeadFilters) => void;
  onTaskChange: (taskId: string) => void;
  onSelectLead: (leadId: string) => void;
  onCloseLead: () => void;
  onToggleSelect: (leadId: string) => void;
  onToggleAll: () => void;
  onSort: (key: keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>) => void;
  onStatusChange: LeadDetailsProps['onStatusChange'];
  onCommentChange: LeadDetailsProps['onCommentChange'];
}

type LeadDetailsProps = Parameters<typeof LeadDetails>[0];

export function LeadsPage({
  filteredLeads,
  taskOptions,
  selectedTaskId,
  filters,
  selectedIds,
  selectedLead,
  sortKey,
  sortDirection,
  onFiltersChange,
  onTaskChange,
  onSelectLead,
  onCloseLead,
  onToggleSelect,
  onToggleAll,
  onSort,
  onStatusChange,
  onCommentChange,
}: LeadsPageProps) {
  useEffect(() => {
    if (!selectedLead) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseLead();
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onCloseLead, selectedLead]);

  return (
    <section className="leads-layout">
      <LeadTable
        leads={filteredLeads}
        taskOptions={taskOptions}
        selectedTaskId={selectedTaskId}
        filters={filters}
        selectedIds={selectedIds}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onFiltersChange={onFiltersChange}
        onTaskChange={onTaskChange}
        onSelectLead={onSelectLead}
        onToggleSelect={onToggleSelect}
        onToggleAll={onToggleAll}
        onSort={onSort}
      />
      {selectedLead && (
        <div className="lead-modal-backdrop" onMouseDown={(event) => event.currentTarget === event.target && onCloseLead()}>
          <LeadDetails
            lead={selectedLead}
            onClose={onCloseLead}
            onStatusChange={onStatusChange}
            onCommentChange={onCommentChange}
          />
        </div>
      )}
    </section>
  );
}
