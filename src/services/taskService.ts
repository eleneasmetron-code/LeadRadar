import type { CsvCompanyRow, LogEntry, SearchTask, SearchTaskInput } from '../types';
import { createId, todayIso } from '../utils/id';
import { buildLeadFromCompany } from './leadFactory';
import { markDuplicates } from './duplicateService';

export function createTask(input: SearchTaskInput): SearchTask {
  return {
    ...input,
    id: createId('task'),
    status: 'draft',
    progress: 0,
    found: 0,
    checked: 0,
    duplicates: 0,
    errors: 0,
    leadsKept: 0,
    startedAt: '',
    completedAt: '',
  };
}

export interface ProcessTaskResult {
  task: SearchTask;
  leads: ReturnType<typeof markDuplicates>;
  logs: LogEntry[];
}

export function processTask(task: SearchTask, rows: CsvCompanyRow[] = []): ProcessTaskResult {
  const startedAt = todayIso();
  const limitedRows = rows.slice(0, Math.max(1, task.limit || rows.length));
  const rawLeads = limitedRows.map((row) => buildLeadFromCompany(row, task));
  const leads = markDuplicates(rawLeads);
  const duplicateCount = leads.filter((lead) => lead.leadStatus === 'duplicate').length;
  const errorCount = leads.filter((lead) => lead.siteStatus === 'down' || lead.siteStatus === 'slow').length;
  const completedAt = todayIso();

  const completedTask: SearchTask = {
    ...task,
    status: errorCount > 0 ? 'completed-with-errors' : 'completed',
    progress: 100,
    found: limitedRows.length,
    checked: leads.length,
    duplicates: duplicateCount,
    errors: errorCount,
    leadsKept: leads.length - duplicateCount,
    startedAt,
    completedAt,
  };

  const logs: LogEntry[] = [
    {
      id: createId('log'),
      taskId: task.id,
      level: 'info',
      message: `Задача "${task.title}" запущена.`,
      createdAt: startedAt,
    },
    {
      id: createId('log'),
      taskId: task.id,
      level: duplicateCount > 0 ? 'warning' : 'info',
      message: `Найдено дублей: ${duplicateCount}.`,
      createdAt: completedAt,
    },
    {
      id: createId('log'),
      taskId: task.id,
      level: errorCount > 0 ? 'warning' : 'info',
      message: `Ошибок проверки сайтов: ${errorCount}.`,
      createdAt: completedAt,
    },
  ];

  leads
    .filter((lead) => lead.siteStatus === 'slow' || lead.siteStatus === 'down')
    .forEach((lead) => {
      logs.push({
        id: createId('log'),
        taskId: task.id,
        level: 'warning',
        message: `Сайт лида "${lead.name}" требует ручной проверки.`,
        url: lead.website,
        createdAt: completedAt,
      });
    });

  return {
    task: completedTask,
    leads,
    logs,
  };
}
