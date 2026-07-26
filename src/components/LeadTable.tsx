import { ArrowDownAZ, ArrowUpAZ, ExternalLink } from 'lucide-react';
import { leadStatusLabels } from '../constants';
import type { CandidateQuality, Lead, LeadFilters, LeadStatus } from '../types';
import { ScoreBadge } from './ScoreBadge';
import { StatusPill } from './StatusPill';

interface LeadTableProps {
  leads: Lead[];
  taskOptions: Array<{ id: string; title: string; count: number }>;
  selectedTaskId: string;
  filters: LeadFilters;
  selectedIds: string[];
  sortKey: keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>;
  sortDirection: 'asc' | 'desc';
  onFiltersChange: (filters: LeadFilters) => void;
  onTaskChange: (taskId: string) => void;
  onSelectLead: (leadId: string) => void;
  onToggleSelect: (leadId: string) => void;
  onToggleAll: () => void;
  onSort: (key: keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>) => void;
}

export function LeadTable({
  leads,
  taskOptions,
  selectedTaskId,
  filters,
  selectedIds,
  sortKey,
  sortDirection,
  onFiltersChange,
  onTaskChange,
  onSelectLead,
  onToggleSelect,
  onToggleAll,
  onSort,
}: LeadTableProps) {
  const cities = [...new Set(leads.map((lead) => lead.city))].filter(Boolean);
  const niches = [...new Set(leads.map((lead) => lead.niche))].filter(Boolean);
  const sources = [...new Set(leads.map((lead) => lead.sourceName))].filter(Boolean);
  const allSelected = leads.length > 0 && leads.every((lead) => selectedIds.includes(lead.id));
  const qualityLabels: Record<CandidateQuality | 'all', string> = {
    all: 'Все найденные',
    strong: 'Подходящие',
    review: 'Проверить',
    rejected: 'Сомнительные',
  };
  const activeCandidateQuality = filters.candidateQuality ?? 'all';

  function patch(partial: Partial<LeadFilters>) {
    onFiltersChange({ ...filters, ...partial });
  }

  return (
    <div className="panel table-panel">
      <div className="task-scope-bar">
        <label>
          Лиды по задаче
          <select value={selectedTaskId} onChange={(event) => onTaskChange(event.target.value)}>
            <option value="all">Все задачи</option>
            {taskOptions.map((task) => (
              <option value={task.id} key={task.id}>
                {task.title} · {task.count}
              </option>
            ))}
          </select>
        </label>
        <span>Выбери задачу, чтобы смотреть её результаты отдельно.</span>
      </div>

      <div className="filters-bar">
        <input
          className="search-input"
          placeholder="Поиск по названию, сайту, телефону, email или городу"
          value={filters.query}
          onChange={(event) => patch({ query: event.target.value })}
        />
        <select value={filters.city} onChange={(event) => patch({ city: event.target.value })}>
          <option value="">Все города</option>
          {cities.map((city) => (
            <option value={city} key={city}>
              {city}
            </option>
          ))}
        </select>
        <select value={filters.niche} onChange={(event) => patch({ niche: event.target.value })}>
          <option value="">Все ниши</option>
          {niches.map((niche) => (
            <option value={niche} key={niche}>
              {niche}
            </option>
          ))}
        </select>
        <select value={filters.status} onChange={(event) => patch({ status: event.target.value as LeadStatus | 'all' })}>
          <option value="all">Все статусы</option>
          {Object.entries(leadStatusLabels).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
        <select value={filters.source} onChange={(event) => patch({ source: event.target.value })}>
          <option value="">Все источники</option>
          {sources.map((source) => (
            <option value={source} key={source}>
              {source}
            </option>
          ))}
        </select>
        <select value={activeCandidateQuality} onChange={(event) => patch({ candidateQuality: event.target.value as CandidateQuality | 'all' })}>
          {Object.entries(qualityLabels).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="quick-filters">
        <label>
          <input type="checkbox" checked={filters.highPotential} onChange={(event) => patch({ highPotential: event.target.checked })} />
          высокий потенциал
        </label>
        <label>
          <input type="checkbox" checked={filters.hasPhone} onChange={(event) => patch({ hasPhone: event.target.checked })} />
          есть телефон
        </label>
        <label>
          <input type="checkbox" checked={filters.hasEmail} onChange={(event) => patch({ hasEmail: event.target.checked })} />
          есть email
        </label>
        <label>
          <input type="checkbox" checked={filters.noWebsite} onChange={(event) => patch({ noWebsite: event.target.checked })} />
          нет сайта
        </label>
        <label>
          <input type="checkbox" checked={filters.oldSite} onChange={(event) => patch({ oldSite: event.target.checked })} />
          старый сайт
        </label>
        <label>
          <input type="checkbox" checked={filters.noForm} onChange={(event) => patch({ noForm: event.target.checked })} />
          нет формы
        </label>
        <label>
          <input type="checkbox" checked={filters.siteDown} onChange={(event) => patch({ siteDown: event.target.checked })} />
          сайт с ошибкой
        </label>
      </div>

      <div className="table-meta">
        <span>Показано: {leads.length}</span>
        <span>Выбрано: {selectedIds.length}</span>
        <span>Оценка: {filters.minScore}-{filters.maxScore}</span>
        <span>Режим: {qualityLabels[activeCandidateQuality]}</span>
      </div>

      <div className="lead-list-wrap">
        <div className="lead-list-head">
          <label className="lead-select-all">
            <input type="checkbox" checked={allSelected} onChange={onToggleAll} />
            все
          </label>
          <SortControl label="Оценка" active={sortKey === 'score'} direction={sortDirection} onClick={() => onSort('score')} />
          <SortControl label="Название" active={sortKey === 'name'} direction={sortDirection} onClick={() => onSort('name')} />
          <SortControl label="Город" active={sortKey === 'city'} direction={sortDirection} onClick={() => onSort('city')} />
          <SortControl label="Проверка" active={sortKey === 'checkedAt'} direction={sortDirection} onClick={() => onSort('checkedAt')} />
        </div>

        <div className="lead-list" role="list">
          {leads.map((lead) => {
            const quality = lead.candidateQuality ?? 'review';

            return (
            <article
              className="lead-row"
              data-selected={selectedIds.includes(lead.id)}
              key={lead.id}
              onClick={() => onSelectLead(lead.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectLead(lead.id);
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className="lead-row-check" onClick={(event) => event.stopPropagation()}>
                <input
                  aria-label={`Выбрать ${lead.name}`}
                  type="checkbox"
                  checked={selectedIds.includes(lead.id)}
                  onChange={() => onToggleSelect(lead.id)}
                />
              </div>

              <div className="lead-score-cell">
                <ScoreBadge score={lead.score} />
              </div>

              <div className="lead-company-cell">
                <strong>{lead.name}</strong>
                <small>{[lead.city, lead.niche].filter(Boolean).join(', ')}</small>
                {lead.possibleDuplicate && <small className="duplicate-note">Похожий: {lead.possibleDuplicate}</small>}
              </div>

              <div className="lead-site-cell">
                <span className="lead-cell-label">Сайт</span>
                {lead.website ? (
                  <a href={lead.website} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
                    открыть <ExternalLink size={13} />
                  </a>
                ) : (
                  <span className="muted">нет сайта</span>
                )}
              </div>

              <div className="lead-contact-cell">
                <span className="lead-cell-label">Контакты</span>
                <span>{lead.phone || <span className="muted">телефон не найден</span>}</span>
                <span>{lead.email || <span className="muted">email не найден</span>}</span>
              </div>

              <div className="lead-reason-cell">
                <span className="lead-cell-label">Причина</span>
                <p>{lead.reason}</p>
              </div>

              <div className="lead-state-cell">
                <span className={`quality-pill quality-${quality}`}>{qualityLabels[quality]}</span>
                <StatusPill type="site" value={lead.siteStatus} />
                <StatusPill type="lead" value={lead.leadStatus} />
                <span className="source-pill">{lead.sourceName}</span>
              </div>
            </article>
            );
          })}
        </div>
      </div>
      {leads.length === 0 && <div className="empty-state">Лидов по выбранным фильтрам нет.</div>}
    </div>
  );
}

interface SortHeadProps {
  label: string;
  active: boolean;
  direction: 'asc' | 'desc';
  onClick: () => void;
}

function SortControl({ label, active, direction, onClick }: SortHeadProps) {
  const Icon = direction === 'asc' ? ArrowUpAZ : ArrowDownAZ;
  return (
    <button className={`sort-button ${active ? 'is-active' : ''}`} type="button" onClick={onClick}>
      {label}
      {active && <Icon size={14} />}
    </button>
  );
}
