import type { DashboardSettings, Lead, LogEntry, SearchTask } from '../types';

const keys = {
  version: 'lead-radar:storage-version',
  leads: 'lead-radar:leads',
  tasks: 'lead-radar:tasks',
  logs: 'lead-radar:logs',
  settings: 'lead-radar:settings',
  auth: 'lead-radar:auth',
};

const currentStorageVersion = 'no-default-offer-v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export const storageService = {
  ensureCurrentVersion: () => {
    if (localStorage.getItem(keys.version) === currentStorageVersion) return;
    localStorage.removeItem(keys.leads);
    localStorage.removeItem(keys.tasks);
    localStorage.removeItem(keys.logs);
    localStorage.removeItem(keys.settings);
    localStorage.setItem(keys.version, currentStorageVersion);
  },
  loadLeads: () => loadJson<Lead[]>(keys.leads, []),
  saveLeads: (leads: Lead[]) => saveJson(keys.leads, leads),
  loadTasks: () => loadJson<SearchTask[]>(keys.tasks, []),
  saveTasks: (tasks: SearchTask[]) => saveJson(keys.tasks, tasks),
  loadLogs: () => loadJson<LogEntry[]>(keys.logs, []),
  saveLogs: (logs: LogEntry[]) => saveJson(keys.logs, logs),
  loadSettings: (fallback: DashboardSettings) => loadJson<DashboardSettings>(keys.settings, fallback),
  saveSettings: (settings: DashboardSettings) => saveJson(keys.settings, settings),
  isAuthenticated: () => localStorage.getItem(keys.auth) === 'true',
  setAuthenticated: (value: boolean) => localStorage.setItem(keys.auth, String(value)),
  clearAll: () => {
    localStorage.removeItem(keys.leads);
    localStorage.removeItem(keys.tasks);
    localStorage.removeItem(keys.logs);
    localStorage.removeItem(keys.settings);
  },
};
