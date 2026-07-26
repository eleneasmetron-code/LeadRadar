import type { CsvCompanyRow, DashboardSettings, LogEntry, SearchTaskInput } from '../types';

interface WebSearchResponse {
  rows: CsvCompanyRow[];
  logs: LogEntry[];
  query: string;
}

export async function searchCompaniesOnline(
  input: SearchTaskInput,
  settings: Pick<DashboardSettings, 'blockedDomains' | 'requestLimit' | 'safeMode'>,
  signal?: AbortSignal,
): Promise<WebSearchResponse> {
  const limit = Math.max(1, Math.min(input.limit, settings.requestLimit, settings.safeMode ? 50 : 80));
  const response = await fetch('/api/web-search', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      task: input,
      limit,
      blockedDomains: settings.blockedDomains,
      safeMode: settings.safeMode,
    }),
  });

  const data = (await response.json().catch(() => null)) as Partial<WebSearchResponse> & { error?: string } | null;

  if (!response.ok) {
    throw new Error(data?.error ?? `ошибка поиска ${response.status}`);
  }

  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    logs: Array.isArray(data?.logs) ? data.logs : [],
    query: String(data?.query ?? ''),
  };
}
