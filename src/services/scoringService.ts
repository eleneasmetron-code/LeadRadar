import type { LeadSignals } from '../types';

export interface ScoreInput {
  name: string;
  niche: string;
  offer: string;
  description: string;
  signals: LeadSignals;
}

export interface ScoreResult {
  score: number;
  reason: string;
  suggestedOffer: string;
  aiComment: string;
  risks: string[];
  missingData: string[];
  tags: string[];
}

export function scoreLead(input: ScoreInput): ScoreResult {
  const { signals, offer } = input;
  let score = 35;
  const pluses: string[] = [];
  const risks: string[] = [];
  const missingData: string[] = [];
  const tags = new Set<string>();

  if (signals.isLocalBusiness) {
    score += 10;
    pluses.push('локальный бизнес');
  }
  if (signals.hasWebsite) {
    score += 8;
    pluses.push('сайт есть');
  } else {
    score += 22;
    pluses.push('сайт не найден');
    tags.add('нет сайта');
  }
  if (signals.staleContent || signals.siteType === 'old-site') {
    score += 18;
    pluses.push('сайт выглядит устаревшим');
    tags.add('старый сайт');
  }
  if (!signals.hasForm) {
    score += 10;
    pluses.push('нет формы заявки');
    tags.add('нет формы');
  }
  if (!signals.hasBooking && offer.toLowerCase().includes('запис')) {
    score += 10;
    pluses.push('нет онлайн-записи');
  }
  if (signals.hasPhone || signals.hasEmail) {
    score += 12;
    pluses.push('контакты есть');
  } else {
    score -= 20;
    missingData.push('не найдены телефон и email');
    risks.push('нужно вручную найти контакт');
  }
  if (signals.siteType === 'modern-site') {
    score -= 20;
    risks.push('сайт выглядит современным');
  }
  if (!signals.siteWorks && signals.hasWebsite) {
    score -= 12;
    risks.push('сайт требует ручной проверки');
  }
  if (signals.isLargeNetwork) {
    score -= 10;
    risks.push('у крупной сети может быть сложнее выйти на решение');
  }
  if (!signals.hasEmail) missingData.push('email не найден');
  if (!signals.hasPhone) missingData.push('телефон не найден');
  if (!signals.hasHttps && signals.hasWebsite) tags.add('нет HTTPS');
  if (score >= 70) tags.add('хороший лид');
  if (score < 45) tags.add('не подходит');

  const normalizedScore = Math.max(0, Math.min(100, score));
  const reason = pluses.length > 0 ? pluses.join(', ') : 'данных мало';
  const suggestedOffer = offer.trim()
    ? `Учитывать при оценке: ${offer.trim()}.`
    : 'Идея предложения не задана. Оценка построена только по найденным признакам.';
  const aiComment =
    normalizedScore >= 70
      ? `Подходит: ${reason}. ${missingData.length ? `Не хватает: ${missingData.join(', ')}.` : 'Данных достаточно для первичного контакта.'}`
      : `Проверить вручную: ${reason}. ${risks.length ? `Риски: ${risks.join(', ')}.` : 'Данных пока мало.'}`;

  return {
    score: normalizedScore,
    reason,
    suggestedOffer,
    aiComment,
    risks,
    missingData,
    tags: [...tags],
  };
}
