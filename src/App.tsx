import { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ExportPage } from './components/ExportPage';
import { ImportPage } from './components/ImportPage';
import { LeadsPage } from './components/LeadsPage';
import { LoginScreen } from './components/LoginScreen';
import { LogsPage } from './components/LogsPage';
import { OverviewPage } from './components/OverviewPage';
import { SettingsPage } from './components/SettingsPage';
import { TasksPage } from './components/TasksPage';
import { downloadCsv, exportLeadsToCsv } from './services/csvService';
import { markDuplicates } from './services/duplicateService';
import { applyOpenRouterScore, scoreLeadWithOpenRouter } from './services/openRouterAiService';
import { storageService } from './services/storageService';
import { createTask, processTask } from './services/taskService';
import { searchCompaniesOnline } from './services/webSearchService';
import type { CsvCompanyRow, DashboardSettings, Lead, LeadFilters, LeadStatus, PageId, SearchTask, SearchTaskInput } from './types';
import { filterLeads, sortLeads } from './utils/filterLeads';

const defaultFilters: LeadFilters = {
  query: '',
  city: '',
  niche: '',
  minScore: 0,
  maxScore: 100,
  hasEmail: false,
  hasPhone: false,
  siteDown: false,
  noWebsite: false,
  noForm: false,
  oldSite: false,
  highPotential: false,
  candidateQuality: 'all',
  status: 'all',
  source: '',
};

const defaultSettings: DashboardSettings = {
  safeMode: import.meta.env.VITE_SAFE_MODE !== 'false',
  requestDelayMs: Number(import.meta.env.VITE_REQUEST_DELAY_MS ?? 800),
  requestLimit: Number(import.meta.env.VITE_REQUEST_LIMIT ?? 100),
  openRouterModel: 'z-ai/glm-4.5-air:free',
  googleSheetsId: import.meta.env.VITE_GOOGLE_SHEETS_ID ?? '',
  blockedDomains: 'linkedin.com\nfacebook.com/login\ninstagram.com/accounts',
  scoringTemplate:
    'Плюсы: локальный бизнес, старый сайт, нет сайта, нет формы, есть контакты. Минусы: современный сайт, нет контактов, крупная сеть, данные неполные. Не выдумывать факты.',
};

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

type TaskRunResult = 'completed' | 'stopped' | 'failed';
type TaskQueueMode = 'replace' | 'append';

interface QueuedTaskJob {
  task: SearchTask;
  rows: CsvCompanyRow[];
  mode: TaskQueueMode;
}

const maxQueuedTasks = 10;

function makeRuntimeLog(taskId: string, level: 'info' | 'warning' | 'error', message: string) {
  return {
    id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    taskId,
    level,
    message,
    createdAt: new Date().toISOString(),
  };
}

function isStopError(error: unknown) {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && /останов|abort|aborted/i.test(error.message))
  );
}

export function App() {
  storageService.ensureCurrentVersion();

  const [activePage, setActivePage] = useState<PageId>('overview');
  const [isAuthenticated, setIsAuthenticated] = useState(() => storageService.isAuthenticated());
  const [leads, setLeads] = useState<Lead[]>(() => storageService.loadLeads());
  const [tasks, setTasks] = useState<SearchTask[]>(() => storageService.loadTasks());
  const [logs, setLogs] = useState(() => storageService.loadLogs());
  const [settings, setSettings] = useState<DashboardSettings>(() => ({
    ...defaultSettings,
    ...storageService.loadSettings(defaultSettings),
  }));
  const [filters, setFilters] = useState<LeadFilters>(defaultFilters);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [sortKey, setSortKey] = useState<keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>>('score');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [isProcessing, setIsProcessing] = useState(false);
  const taskAbortControllerRef = useRef<AbortController | null>(null);
  const taskQueueRef = useRef<QueuedTaskJob[]>([]);
  const queueProcessingRef = useRef(false);
  const queueStopRef = useRef(false);
  const legacyLeadsLinkedRef = useRef(false);

  useEffect(() => storageService.saveLeads(leads), [leads]);
  useEffect(() => storageService.saveTasks(tasks), [tasks]);
  useEffect(() => storageService.saveLogs(logs), [logs]);
  useEffect(() => storageService.saveSettings(settings), [settings]);
  useEffect(() => {
    if (legacyLeadsLinkedRef.current || tasks.length === 0) return;
    legacyLeadsLinkedRef.current = true;
    setLeads((current) => {
      if (!current.some((lead) => !lead.taskId)) return current;
      return current.map((lead) => (lead.taskId ? lead : { ...lead, taskId: tasks[0].id }));
    });
  }, [tasks]);

  const scopedLeads = useMemo(() => {
    return selectedTaskId === 'all' ? leads : leads.filter((lead) => lead.taskId === selectedTaskId);
  }, [leads, selectedTaskId]);

  const taskOptions = useMemo(() => {
    return tasks.map((task) => ({
      id: task.id,
      title: task.title,
      count: leads.filter((lead) => lead.taskId === task.id).length,
    }));
  }, [leads, tasks]);

  const filteredLeads = useMemo(() => {
    return sortLeads(filterLeads(scopedLeads, filters), sortKey, sortDirection);
  }, [filters, scopedLeads, sortDirection, sortKey]);

  const selectedLead = useMemo(() => leads.find((lead) => lead.id === selectedLeadId) ?? null, [leads, selectedLeadId]);

  async function executeQueuedTask(task: SearchTask, rows: CsvCompanyRow[] = [], mode: TaskQueueMode = 'append'): Promise<TaskRunResult> {
    const processingDelay = Math.max(180, Math.min(settings.requestDelayMs, 1000));
    const abortController = new AbortController();
    let workingRows = rows;

    taskAbortControllerRef.current = abortController;
    setIsProcessing(true);
    setTasks((current) =>
      current.map((item) =>
        item.id === task.id ? { ...item, status: 'running', progress: 8, startedAt: new Date().toISOString() } : item,
      ),
    );
    setActivePage('tasks');

    const patchTask = (partial: Partial<SearchTask>) => {
      setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, ...partial } : item)));
    };

    const clearActiveTask = () => {
      if (taskAbortControllerRef.current === abortController) {
        taskAbortControllerRef.current = null;
      }
    };

    const finishStoppedTask = () => {
      const completedAt = new Date().toISOString();
      patchTask({ status: 'stopped', progress: 100, completedAt });
      setLogs((current) => [makeRuntimeLog(task.id, 'warning', `Задача "${task.title}" остановлена пользователем.`), ...current]);
      clearActiveTask();
    };

    const stopIfNeeded = () => {
      if (!abortController.signal.aborted) return false;
      finishStoppedTask();
      return true;
    };

    if (workingRows.length === 0) {
      try {
        patchTask({ status: 'searching', progress: 18 });
        const searchResult = await searchCompaniesOnline(task, settings, abortController.signal);
        workingRows = searchResult.rows;
        setLogs((current) => [...searchResult.logs.map((log) => ({ ...log, taskId: task.id })), ...current]);
      } catch (error) {
        if (abortController.signal.aborted || isStopError(error)) {
          finishStoppedTask();
          return 'stopped';
        }

        const completedAt = new Date().toISOString();
        patchTask({
          status: 'completed-with-errors',
          progress: 100,
          errors: 1,
          completedAt,
        });
        setLogs((current) => [
          {
            id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
            taskId: task.id,
            level: 'error',
            message: error instanceof Error ? `Интернет-поиск не выполнен: ${error.message}` : 'Интернет-поиск не выполнен.',
            createdAt: completedAt,
          },
          ...current,
        ]);
        clearActiveTask();
        return 'failed';
      }
    }

    if (stopIfNeeded()) return 'stopped';

    if (workingRows.length === 0) {
      const completedAt = new Date().toISOString();
      patchTask({
        status: 'completed-with-errors',
        progress: 100,
        found: 0,
        checked: 0,
        errors: 1,
        leadsKept: 0,
        completedAt,
      });
      setLogs((current) => [
        {
          id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
          taskId: task.id,
          level: 'warning',
          message: 'Поиск не дал компаний. Заполни нишу, город, страну или загрузи CSV.',
          createdAt: completedAt,
        },
        ...current,
      ]);
      clearActiveTask();
      return 'failed';
    }

    await sleep(processingDelay);
    if (stopIfNeeded()) return 'stopped';
    patchTask({ status: 'searching', progress: 28, found: workingRows.length });
    await sleep(processingDelay);
    if (stopIfNeeded()) return 'stopped';
    patchTask({ status: 'checking', progress: 52, checked: Math.ceil(workingRows.length / 2) });
    await sleep(processingDelay);
    if (stopIfNeeded()) return 'stopped';
    patchTask({ status: 'enriching', progress: 72, checked: workingRows.length });
    await sleep(processingDelay);
    if (stopIfNeeded()) return 'stopped';
    patchTask({ status: 'scoring', progress: 88 });
    await sleep(processingDelay);
    if (stopIfNeeded()) return 'stopped';

    const result = processTask(task, workingRows);
    let preparedLeads = result.leads;
    let preparedLogs = result.logs;

    if (task.enableAi) {
      patchTask({ status: 'scoring', progress: 92 });
      let aiSuccessCount = 0;
      let aiFailureStreak = 0;

      for (const [index, lead] of preparedLeads.entries()) {
        if (stopIfNeeded()) return 'stopped';
        patchTask({ status: 'scoring', progress: Math.min(98, 92 + Math.floor(((index + 1) / preparedLeads.length) * 6)) });

        try {
          const aiScore = await scoreLeadWithOpenRouter(lead, task.offer, settings.openRouterModel, abortController.signal);
          preparedLeads = preparedLeads.map((item) => (item.id === lead.id ? applyOpenRouterScore(item, aiScore) : item));
          aiSuccessCount += 1;
          aiFailureStreak = 0;
        } catch (error) {
          if (abortController.signal.aborted || isStopError(error)) {
            finishStoppedTask();
            return 'stopped';
          }

          aiFailureStreak += 1;
          preparedLogs = [
            {
              id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
              taskId: task.id,
              level: 'warning',
              message:
                error instanceof Error
                  ? `OpenRouter не оценил "${lead.name}": ${error.message}`
                  : `OpenRouter не оценил "${lead.name}"`,
              createdAt: new Date().toISOString(),
            },
            ...preparedLogs,
          ];

          if (aiFailureStreak >= 2) {
            preparedLogs = [
              makeRuntimeLog(task.id, 'warning', 'OpenRouter два раза подряд не ответил. Остальные лиды оставлены с локальной оценкой, чтобы задача не зависла.'),
              ...preparedLogs,
            ];
            break;
          }
        }
      }

      preparedLogs = [
        {
          id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
          taskId: task.id,
          level: aiSuccessCount > 0 ? 'info' : 'warning',
          message:
            aiSuccessCount > 0
              ? `OpenRouter оценил лиды через модель ${settings.openRouterModel}: ${aiSuccessCount}.`
              : 'OpenRouter не смог оценить лиды, оставлена локальная оценка по правилам.',
          createdAt: new Date().toISOString(),
        },
        ...preparedLogs,
      ];
    }

    setTasks((current) => current.map((item) => (item.id === task.id ? result.task : item)));
    setLogs((current) => [...preparedLogs, ...current]);
    setLeads((current) => (mode === 'append' ? markDuplicates([...current, ...preparedLeads]) : preparedLeads));
    setSelectedTaskId(task.id);
    setSelectedIds([]);
    setSelectedLeadId('');
    clearActiveTask();
    return 'completed';
  }

  function runTask(input: SearchTaskInput, rows: CsvCompanyRow[] = [], mode: TaskQueueMode = 'append') {
    const activeAndWaitingCount = taskQueueRef.current.length + (queueProcessingRef.current ? 1 : 0);
    if (activeAndWaitingCount >= maxQueuedTasks) {
      setLogs((current) => [
        makeRuntimeLog('queue', 'warning', `В очереди уже ${maxQueuedTasks} задач. Дождись завершения или останови очередь.`),
        ...current,
      ]);
      setActivePage('logs');
      return;
    }

    const task = createTask({ ...input, limit: Math.min(input.limit, settings.requestLimit) });
    const queuedTask: SearchTask = { ...task, status: 'queued' };
    taskQueueRef.current.push({ task: queuedTask, rows, mode });
    setTasks((current) => [queuedTask, ...current]);
    setActivePage('tasks');
    void processTaskQueue();
  }

  async function processTaskQueue() {
    if (queueProcessingRef.current) return;

    queueProcessingRef.current = true;
    queueStopRef.current = false;
    setIsProcessing(true);

    while (taskQueueRef.current.length > 0 && !queueStopRef.current) {
      const job = taskQueueRef.current.shift();
      if (!job) break;

      const result = await executeQueuedTask(job.task, job.rows, job.mode);
      if (result === 'stopped') break;
    }

    queueProcessingRef.current = false;
    queueStopRef.current = false;
    taskAbortControllerRef.current = null;
    setIsProcessing(false);
    setActivePage('leads');
  }

  function stopProcessing() {
    queueStopRef.current = true;
    const waitingJobs = taskQueueRef.current.splice(0);
    if (waitingJobs.length > 0) {
      const completedAt = new Date().toISOString();
      const waitingIds = new Set(waitingJobs.map((job) => job.task.id));
      setTasks((current) =>
        current.map((task) =>
          waitingIds.has(task.id)
            ? {
                ...task,
                status: 'stopped',
                progress: 100,
                completedAt,
              }
            : task,
        ),
      );
    }
    taskAbortControllerRef.current?.abort();
  }

  function handleTaskScopeChange(taskId: string) {
    setSelectedTaskId(taskId);
    setSelectedIds([]);
    setSelectedLeadId('');
  }

  function handleLogin() {
    storageService.setAuthenticated(true);
    setIsAuthenticated(true);
  }

  function handleLogout() {
    storageService.setAuthenticated(false);
    setIsAuthenticated(false);
  }

  function handleToggleSelect(leadId: string) {
    setSelectedIds((current) => (current.includes(leadId) ? current.filter((id) => id !== leadId) : [...current, leadId]));
  }

  function handleToggleAll() {
    const visibleIds = filteredLeads.map((lead) => lead.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) => (allSelected ? current.filter((id) => !visibleIds.includes(id)) : [...new Set([...current, ...visibleIds])]));
  }

  function handleSort(key: keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>) {
    if (sortKey === key) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDirection(key === 'score' ? 'desc' : 'asc');
  }

  function updateLeadStatus(leadId: string, status: LeadStatus) {
    setLeads((current) =>
      current.map((lead) =>
        lead.id === leadId
          ? {
              ...lead,
              leadStatus: status,
              statusHistory: [
                ...lead.statusHistory,
                {
                  status,
                  date: new Date().toISOString(),
                  note: 'Статус изменён менеджером',
                },
              ],
            }
          : lead,
      ),
    );
  }

  function updateLeadComment(leadId: string, comment: string) {
    setLeads((current) => current.map((lead) => (lead.id === leadId ? { ...lead, managerComment: comment } : lead)));
  }

  function handleImport(rows: CsvCompanyRow[]) {
    runTask(
      {
        title: `CSV импорт: ${rows.length} строк`,
        niche: rows[0]?.niche || 'смешанный список',
        city: rows[0]?.city || 'разные города',
        country: rows[0]?.country || '',
        keywords: 'csv импорт',
        offer: '',
        limit: rows.length,
        depth: 'normal',
        enableAi: true,
        autoExport: false,
      },
      rows,
      'append',
    );
  }

  function handleExport(mode: 'all' | 'selected' | 'filtered' | 'interesting') {
    const source =
      mode === 'selected'
        ? leads.filter((lead) => selectedIds.includes(lead.id))
        : mode === 'filtered'
          ? filteredLeads
          : mode === 'interesting'
            ? leads.filter((lead) => lead.leadStatus === 'interesting')
            : leads;

    if (source.length === 0) return;

    downloadCsv(`lead-radar-${mode}.csv`, exportLeadsToCsv(source));
    const exportedIds = new Set(source.map((lead) => lead.id));
    setLeads((current) =>
      current.map((lead) =>
        exportedIds.has(lead.id)
          ? {
              ...lead,
              leadStatus: 'exported',
              statusHistory: [
                ...lead.statusHistory,
                {
                  status: 'exported',
                  date: new Date().toISOString(),
                  note: 'Лид попал в CSV-экспорт',
                },
              ],
            }
          : lead,
      ),
    );
  }

  function resetData() {
    storageService.clearAll();
    setLeads([]);
    setTasks([]);
    setLogs([]);
    setSelectedTaskId('all');
    setSelectedIds([]);
    setSelectedLeadId('');
  }

  function deleteTask(taskId: string) {
    taskQueueRef.current = taskQueueRef.current.filter((job) => job.task.id !== taskId);
    setTasks((current) => current.filter((task) => task.id !== taskId));
    setLogs((current) => current.filter((log) => log.taskId !== taskId));
    if (selectedTaskId === taskId) {
      setSelectedTaskId('all');
    }
  }

  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const currentPage = {
    overview: <OverviewPage leads={leads} tasks={tasks} logs={logs} />,
    tasks: (
      <TasksPage
        tasks={tasks}
        isProcessing={isProcessing}
        onRunTask={runTask}
        onStopTask={stopProcessing}
        onDeleteTask={deleteTask}
      />
    ),
    leads: (
      <LeadsPage
        leads={leads}
        filteredLeads={filteredLeads}
        taskOptions={taskOptions}
        selectedTaskId={selectedTaskId}
        filters={filters}
        selectedIds={selectedIds}
        selectedLead={selectedLead}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onFiltersChange={setFilters}
        onTaskChange={handleTaskScopeChange}
        onSelectLead={setSelectedLeadId}
        onCloseLead={() => setSelectedLeadId('')}
        onToggleSelect={handleToggleSelect}
        onToggleAll={handleToggleAll}
        onSort={handleSort}
        onStatusChange={updateLeadStatus}
        onCommentChange={updateLeadComment}
      />
    ),
    import: <ImportPage isProcessing={isProcessing} onImport={handleImport} />,
    export: (
      <ExportPage
        allCount={leads.length}
        selectedCount={selectedIds.length}
        filteredCount={filteredLeads.length}
        interestingCount={leads.filter((lead) => lead.leadStatus === 'interesting').length}
        onExport={handleExport}
      />
    ),
    logs: <LogsPage logs={logs} tasks={tasks} />,
    settings: <SettingsPage settings={settings} onSettingsChange={setSettings} onResetData={resetData} />,
  } satisfies Record<PageId, React.ReactNode>;

  return (
    <AppShell activePage={activePage} onPageChange={setActivePage} onLogout={handleLogout}>
      {currentPage[activePage]}
    </AppShell>
  );
}
