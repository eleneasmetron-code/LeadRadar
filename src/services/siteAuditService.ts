import type { CsvCompanyRow, LeadSignals, SiteStatus } from '../types';
import { extractContacts } from './contactExtractionService';

export interface SiteAuditResult {
  phone: string;
  email: string;
  contactPage: string;
  siteStatus: SiteStatus;
  signals: LeadSignals;
  tags: string[];
}

function hasText(source: string, words: string[]): boolean {
  const value = source.toLowerCase();
  return words.some((word) => value.includes(word));
}

export function auditCompany(row: CsvCompanyRow): SiteAuditResult {
  const text = `${row.name} ${row.website} ${row.phone} ${row.email} ${row.description} ${row.sourceUrl}`;
  const extracted = extractContacts(text);
  const website = row.website.trim();
  const hasWebsite = website.length > 0;
  const hasHttps = website.startsWith('https://');
  const siteLooksOld = hasText(text, ['стар', 'устар', 'old', '2019', 'http://', 'медленно']);
  const siteLooksModern = hasText(text, ['современ', 'https', 'мобиль', 'crm', 'интернет-магазин']);
  const hasForm = hasText(text, ['форма', 'заявк', 'заказ']);
  const hasBooking = hasText(text, ['онлайн-запис', 'запись', 'yclients', 'dikidi', 'altegio', 'appointment', 'booking']);
  const hasMessenger = hasText(text, ['whatsapp', 'wa.me', 'telegram', 't.me']);
  const noForm = hasText(text, ['нет формы', 'форма заявки не найдена', 'без формы']);
  const noBooking = hasText(text, ['нет онлайн-записи', 'без онлайн-записи']);
  const hasPhone = Boolean(row.phone || extracted.phone);
  const hasEmail = Boolean(row.email || extracted.email);
  const isLargeNetwork = hasText(text, ['сеть', 'филиал', 'крупн']);
  const isSlow = hasText(text, ['медленно', 'slow']);

  let siteStatus: SiteStatus = 'working';
  if (!hasWebsite) siteStatus = 'missing';
  if (isSlow) siteStatus = 'slow';
  if (hasText(text, ['ошибка ssl'])) siteStatus = 'ssl-error';
  if (hasText(text, ['не открывается'])) siteStatus = 'down';

  const siteType: LeadSignals['siteType'] = !hasWebsite
    ? 'no-site'
    : siteLooksOld
      ? 'old-site'
      : hasText(text, ['интернет-магазин', 'магазин'])
        ? 'shop'
        : siteLooksModern
          ? 'modern-site'
          : 'business-card';

  const signals: LeadSignals = {
    hasWebsite,
    siteWorks: hasWebsite && siteStatus !== 'down',
    mobileFriendly: siteLooksModern && !siteLooksOld,
    hasForm: hasForm && !noForm,
    hasBooking: hasBooking && !noBooking,
    hasHttps,
    hasErrors: siteStatus === 'down' || siteStatus === 'ssl-error' || siteStatus === 'slow',
    staleContent: siteLooksOld,
    hasContactsPage: hasWebsite && (hasPhone || hasEmail || hasText(text, ['контакт'])),
    hasEmail,
    hasPhone,
    isLocalBusiness: !isLargeNetwork,
    isLargeNetwork,
    siteType,
  };

  const tags = new Set<string>();
  if (!signals.hasWebsite) tags.add('нет сайта');
  if (signals.staleContent) tags.add('старый сайт');
  if (!signals.hasForm) tags.add('нет формы');
  if (signals.hasForm) tags.add('форма найдена');
  if (signals.hasBooking) tags.add('онлайн-запись');
  if (signals.hasEmail) tags.add('есть email');
  if (signals.hasPhone) tags.add('есть телефон');
  if (hasMessenger) tags.add('есть мессенджер');
  if (!signals.hasPhone && !signals.hasEmail) tags.add('нет контактов');
  if (signals.isLocalBusiness) tags.add('локальный бизнес');
  if (signals.isLargeNetwork) tags.add('крупная компания');
  if (!signals.siteWorks) tags.add('проверить вручную');

  return {
    phone: row.phone || extracted.phone,
    email: row.email || extracted.email,
    contactPage: hasWebsite ? `${website.replace(/\/$/, '')}/contacts` : '',
    siteStatus,
    signals,
    tags: [...tags],
  };
}
