import type { Lead } from '../types';

function normalizeDomain(url: string): string {
  if (!url) return '';
  try {
    const prepared = url.startsWith('http') ? url : `https://${url}`;
    return new URL(prepared).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return url.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();
  }
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function markDuplicates(leads: Lead[]): Lead[] {
  const seen = new Map<string, string>();

  return leads.map((lead) => {
    const domain = normalizeDomain(lead.website);
    const phone = normalizePhone(lead.phone);
    const email = normalizeText(lead.email);
    const name = normalizeText(lead.name);
    const city = normalizeText(lead.city);
    const address = normalizeText(lead.address);
    const keys = [
      domain,
      phone,
      email,
      name && city ? `${name}|${city}` : '',
      address && city ? `${address}|${city}` : '',
    ].filter((key) => key.length > 3);

    const duplicateOf = keys.map((key) => seen.get(key)).find(Boolean);

    if (duplicateOf) {
      return {
        ...lead,
        duplicateOf,
        possibleDuplicate: leads.find((item) => item.id === duplicateOf)?.name ?? 'похожий лид',
        leadStatus: 'duplicate',
        tags: [...new Set([...lead.tags, 'дубль'])],
        statusHistory: [
          ...lead.statusHistory,
          {
            status: 'duplicate' as const,
            date: new Date().toISOString(),
            note: 'Автоматически найден похожий лид',
          },
        ],
      };
    }

    keys.forEach((key) => seen.set(key, lead.id));
    return lead;
  });
}
