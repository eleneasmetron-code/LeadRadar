import type { CsvCompanyRow, Lead } from '../types';

const csvColumns = [
  'name',
  'website',
  'city',
  'country',
  'niche',
  'phone',
  'email',
  'sourceUrl',
  'description',
  'address',
] as const;

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = !quoted;
      continue;
    }

    if (char === ',' && !quoted) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
}

export function parseCsv(text: string): CsvCompanyRow[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const header = splitCsvLine(lines[0]).map((cell) => cell.trim());
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const result = csvColumns.reduce(
      (acc, key) => {
        const index = header.indexOf(key);
        acc[key] = index >= 0 ? cells[index] ?? '' : '';
        return acc;
      },
      {} as Record<(typeof csvColumns)[number], string>,
    );

    return result;
  });
}

function escapeCsv(value: string | number): string {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportLeadsToCsv(leads: Lead[]): string {
  const header = [
    'Название',
    'Сайт',
    'Телефон',
    'Email',
    'Город',
    'Ниша',
    'Оценка',
    'Причина оценки',
    'Предложение',
    'Источник',
    'Статус',
    'Комментарий менеджера',
  ];
  const rows = leads.map((lead) => [
    lead.name,
    lead.website,
    lead.phone,
    lead.email,
    lead.city,
    lead.niche,
    lead.score,
    lead.reason,
    lead.suggestedOffer,
    lead.sourceUrl,
    lead.leadStatus,
    lead.managerComment,
  ]);

  return `\uFEFF${[header, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n')}`;
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
