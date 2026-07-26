import { ExternalLink, X } from 'lucide-react';
import { leadStatusLabels } from '../constants';
import type { Lead, LeadStatus } from '../types';
import { ScoreBadge } from './ScoreBadge';
import { StatusPill } from './StatusPill';

interface LeadDetailsProps {
  lead: Lead | null;
  onClose: () => void;
  onStatusChange: (leadId: string, status: LeadStatus) => void;
  onCommentChange: (leadId: string, comment: string) => void;
}

export function LeadDetails({ lead, onClose, onStatusChange, onCommentChange }: LeadDetailsProps) {
  if (!lead) return null;
  const quality = lead.candidateQuality ?? 'review';
  const qualityLabel =
    quality === 'strong' ? 'Подходящий кандидат' : quality === 'review' ? 'Нужно проверить' : 'Сомнительный кандидат';

  const reason = lead.reason.trim();
  const aiComment = lead.aiComment.trim();
  const extraAiComment = aiComment.toLowerCase().startsWith(reason.toLowerCase())
    ? aiComment.slice(reason.length).replace(/^[\s.:-]+/, '').trim()
    : aiComment;

  return (
    <aside className="details-drawer" role="dialog" aria-modal="true" aria-labelledby="lead-details-title">
      <div className="drawer-head">
        <div>
          <h2 id="lead-details-title">{lead.name}</h2>
          <p>
            {lead.city}, {lead.niche}
          </p>
        </div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Закрыть карточку">
          <X size={18} />
        </button>
      </div>

      <div className="lead-hero-card">
        <ScoreBadge score={lead.score} />
        <div>
          <span className={`quality-pill quality-${quality}`}>{qualityLabel}</span>
          <strong>{lead.reason}</strong>
          {extraAiComment && <p>{extraAiComment}</p>}
        </div>
      </div>

      <section className="drawer-section">
        <h3>Контакты</h3>
        <p>Сайт: {lead.website ? <a href={lead.website} target="_blank" rel="noreferrer">{lead.website}</a> : 'нет сайта'}</p>
        <p>Телефон: {lead.phone || 'не найден'}</p>
        <p>Email: {lead.email || 'не найден'}</p>
        <p>Качество: {qualityLabel}</p>
        <p>Почему: {lead.qualityReason || 'Причина не сохранена для старого лида.'}</p>
        <p>Источник: {lead.sourceUrl}</p>
      </section>

      <section className="drawer-section">
        <h3>Признаки</h3>
        <div className="tag-list">
          {lead.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      </section>

      <section className="drawer-section">
        <h3>Предложение</h3>
        <p>{lead.suggestedOffer}</p>
      </section>

      <section className="drawer-section">
        <h3>Статус</h3>
        <div className="form-row compact">
          <select value={lead.leadStatus} onChange={(event) => onStatusChange(lead.id, event.target.value as LeadStatus)}>
            {Object.entries(leadStatusLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
          <StatusPill type="site" value={lead.siteStatus} />
        </div>
      </section>

      <section className="drawer-section">
        <h3>Комментарий менеджера</h3>
        <textarea value={lead.managerComment} onChange={(event) => onCommentChange(lead.id, event.target.value)} />
      </section>

      <section className="drawer-section">
        <h3>История</h3>
        <div className="history-list">
          {lead.statusHistory.map((item) => (
            <div key={`${item.date}-${item.note}`}>
              <StatusPill type="lead" value={item.status} />
              <span>{new Date(item.date).toLocaleString('ru-RU')}</span>
              <p>{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="drawer-actions">
        {lead.website && (
          <a className="ghost-button" href={lead.website} target="_blank" rel="noreferrer">
            <ExternalLink size={16} />
            Открыть сайт
          </a>
        )}
        <button className="primary-button" type="button" onClick={() => onStatusChange(lead.id, 'exported')}>
          В экспорт
        </button>
      </div>
    </aside>
  );
}
