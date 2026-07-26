import { AlertTriangle, Info } from 'lucide-react';
import type { LogEntry, SearchTask } from '../types';

interface LogsPageProps {
  logs: LogEntry[];
  tasks: SearchTask[];
}

export function LogsPage({ logs, tasks }: LogsPageProps) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Журнал запусков и ошибок</h2>
          <p>Здесь видно, что система не падает, если часть сайтов требует ручной проверки.</p>
        </div>
        <span className="soft-chip">{logs.length} записей</span>
      </div>
      <div className="log-list">
        {logs.length === 0 && <div className="empty-state">Пока журнал пуст.</div>}
        {logs.map((log) => {
          const task = tasks.find((item) => item.id === log.taskId);
          const Icon = log.level === 'info' ? Info : AlertTriangle;
          return (
            <article className={`log-item log-${log.level}`} key={log.id}>
              <Icon size={18} />
              <div>
                <strong>{log.message}</strong>
                <p>{task?.title ?? 'Задача не найдена'}</p>
                {log.url && <small>{log.url}</small>}
              </div>
              <time>{new Date(log.createdAt).toLocaleString('ru-RU')}</time>
            </article>
          );
        })}
      </div>
    </section>
  );
}
