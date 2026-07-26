import type { CsvCompanyRow, Lead, SearchTask } from '../types';
import { createId, todayIso } from '../utils/id';
import { auditCompany } from './siteAuditService';
import { scoreLead } from './scoringService';

export function buildLeadFromCompany(row: CsvCompanyRow, task: Pick<SearchTask, 'id' | 'offer'>): Lead {
  const audit = auditCompany(row);
  const score = scoreLead({
    name: row.name,
    niche: row.niche,
    offer: task.offer,
    description: row.description,
    signals: audit.signals,
  });
  const now = todayIso();
  const candidateQuality = row.candidateQuality ?? 'review';
  const qualityReason = row.qualityReason ?? (candidateQuality === 'strong' ? 'Подходит по основным признакам.' : 'Нужно проверить вручную.');
  const normalizedScore = candidateQuality === 'rejected' ? Math.min(score.score, 45) : score.score;
  const status = candidateQuality === 'rejected' ? 'not-fit' : normalizedScore >= 70 ? 'interesting' : 'new';
  const qualityTag =
    candidateQuality === 'strong' ? 'подходящий кандидат' : candidateQuality === 'review' ? 'проверить вручную' : 'сомнительный кандидат';

  return {
    id: createId('lead'),
    taskId: task.id,
    name: row.name,
    niche: row.niche,
    city: row.city,
    country: row.country || '',
    website: row.website,
    phone: audit.phone,
    email: audit.email,
    contactPage: audit.contactPage,
    sourceUrl: row.sourceUrl,
    sourceName: row.sourceName || (row.sourceUrl ? 'CSV' : 'Ручной ввод'),
    description: row.description,
    address: row.address,
    socials: [],
    checkedAt: now,
    siteStatus: audit.siteStatus,
    leadStatus: status,
    score: normalizedScore,
    reason: qualityReason ? `${score.reason}. ${qualityReason}` : score.reason,
    suggestedOffer: score.suggestedOffer,
    aiComment: score.aiComment,
    managerComment: '',
    risks: score.risks,
    missingData: score.missingData,
    tags: [...new Set([...audit.tags, ...score.tags, qualityTag])],
    candidateQuality,
    qualityReason,
    signals: audit.signals,
    statusHistory: [
      {
        status,
        date: now,
        note: 'Лид создан после безопасной обработки',
      },
    ],
  };
}
