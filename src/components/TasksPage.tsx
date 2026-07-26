import { Play, Square, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { taskStatusLabels } from '../constants';
import type { SearchTask, SearchTaskInput } from '../types';
import { StatusPill } from './StatusPill';

interface TasksPageProps {
  tasks: SearchTask[];
  isProcessing: boolean;
  onRunTask: (input: SearchTaskInput) => void;
  onStopTask: () => void;
  onDeleteTask: (taskId: string) => void;
}

const defaultTask: SearchTaskInput = {
  title: 'Новая задача поиска',
  niche: '',
  city: '',
  country: '',
  keywords: '',
  offer: '',
  limit: 100,
  depth: 'normal',
  enableAi: true,
  autoExport: false,
};

const activeTaskStatuses = ['running', 'searching', 'checking', 'enriching', 'scoring'];

export function TasksPage({ tasks, isProcessing, onRunTask, onStopTask, onDeleteTask }: TasksPageProps) {
  const [form, setForm] = useState<SearchTaskInput>(defaultTask);

  function update<K extends keyof SearchTaskInput>(key: K, value: SearchTaskInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onRunTask(form);
  }

  return (
    <section className="two-column">
      <form className="panel task-form" onSubmit={submit}>
        <div className="panel-heading">
          <div>
            <h2>Новая задача</h2>
            <p>Если CSV не загружен, задача попробует найти компании в открытом интернете.</p>
          </div>
        </div>

        <label>
          Название задачи
          <input value={form.title} onChange={(event) => update('title', event.target.value)} />
        </label>
        <div className="form-row">
          <label>
            Ниша
            <input value={form.niche} onChange={(event) => update('niche', event.target.value)} />
          </label>
          <label>
            Город
            <input value={form.city} onChange={(event) => update('city', event.target.value)} />
          </label>
        </div>
        <div className="form-row">
          <label>
            Страна
            <input value={form.country} onChange={(event) => update('country', event.target.value)} />
          </label>
          <label>
            Лимит
            <input
              type="number"
              min={1}
              max={1000}
              value={form.limit}
              onChange={(event) => update('limit', Number(event.target.value))}
            />
          </label>
        </div>
        <label>
          Ключевые слова
          <input value={form.keywords} onChange={(event) => update('keywords', event.target.value)} />
        </label>
        <label>
          Что учитывать при оценке
          <textarea value={form.offer} onChange={(event) => update('offer', event.target.value)} />
        </label>
        <div className="form-row compact">
          <label className="toggle-line">
            <input
              type="checkbox"
              checked={form.enableAi}
              onChange={(event) => update('enableAi', event.target.checked)}
            />
            ИИ-оценка
          </label>
          <label className="toggle-line">
            <input
              type="checkbox"
              checked={form.autoExport}
              onChange={(event) => update('autoExport', event.target.checked)}
            />
            Экспорт после завершения
          </label>
        </div>
        <button className="primary-button" type="submit">
          <Play size={18} />
          {isProcessing ? 'Добавить задачу в очередь' : 'Найти и обработать'}
        </button>
      </form>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Журнал задач</h2>
            <p>Статус, прогресс и итог обработки.</p>
          </div>
          <span className="soft-chip">{tasks.length} задач</span>
        </div>
        <div className="task-list">
          {tasks.length === 0 && <div className="empty-state">Пока задач нет. Создай первую задачу.</div>}
          {tasks.map((task) => (
            <article className="task-card" key={task.id}>
              <div className="task-card-top">
                <div>
                  <h3>{task.title}</h3>
                  <p>
                    {[task.city, task.niche].filter(Boolean).join(', ') || 'открытый поиск'}
                  </p>
                </div>
                <div className="task-actions">
                  <StatusPill type="task" value={task.status} />
                  <button className="icon-button danger-icon" type="button" onClick={() => onDeleteTask(task.id)} aria-label="Удалить задачу">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="progress-line" aria-label={`Прогресс ${task.progress}%`}>
                <i style={{ width: `${task.progress}%` }} />
              </div>
              <div className="task-metrics">
                <span>Найдено: {task.found}</span>
                <span>Проверено: {task.checked}</span>
                <span>Дубли: {task.duplicates}</span>
                <span>Ошибки: {task.errors}</span>
              </div>
              {activeTaskStatuses.includes(task.status) && (
                <button className="ghost-button small" type="button" disabled={!isProcessing} onClick={onStopTask}>
                  <Square size={15} />
                  Остановить задачу
                </button>
              )}
              <small>{taskStatusLabels[task.status]}</small>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
