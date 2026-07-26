import type { LeadStatus, PageId, SiteStatus, TaskStatus } from './types';

export const pageLabels: Record<PageId, string> = {
  overview: 'Обзор',
  tasks: 'Задачи',
  leads: 'Лиды',
  import: 'Импорт',
  export: 'Экспорт',
  settings: 'Настройки',
  logs: 'Журнал',
};

export const leadStatusLabels: Record<LeadStatus, string> = {
  new: 'новый',
  interesting: 'интересный',
  'not-fit': 'не подходит',
  duplicate: 'дубль',
  exported: 'экспортирован',
};

export const siteStatusLabels: Record<SiteStatus, string> = {
  working: 'работает',
  down: 'не открывается',
  'ssl-error': 'ошибка SSL',
  slow: 'медленно',
  missing: 'нет сайта',
  manual: 'ручная проверка',
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  draft: 'черновик',
  queued: 'в очереди',
  running: 'запущена',
  searching: 'ищет компании',
  checking: 'проверяет сайты',
  enriching: 'обогащает данные',
  scoring: 'оценивает',
  completed: 'завершена',
  'completed-with-errors': 'завершена с ошибками',
  stopped: 'остановлена',
};
