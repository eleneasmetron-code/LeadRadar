import { RotateCcw, Save } from 'lucide-react';
import type { DashboardSettings } from '../types';

interface SettingsPageProps {
  settings: DashboardSettings;
  onSettingsChange: (settings: DashboardSettings) => void;
  onResetData: () => void;
}

export function SettingsPage({ settings, onSettingsChange, onResetData }: SettingsPageProps) {
  function patch(partial: Partial<DashboardSettings>) {
    onSettingsChange({ ...settings, ...partial });
  }

  return (
    <section className="two-column">
      <div className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h2>Настройки</h2>
            <p>Часть настроек хранится в браузере. Настоящие ключи нельзя выкладывать в репозиторий.</p>
          </div>
          <Save size={21} />
        </div>
        <label className="toggle-line">
          <input type="checkbox" checked={settings.safeMode} onChange={(event) => patch({ safeMode: event.target.checked })} />
          Безопасный режим
        </label>
        <div className="form-row">
          <label>
            Задержка, мс
            <input
              type="number"
              value={settings.requestDelayMs}
              onChange={(event) => patch({ requestDelayMs: Number(event.target.value) })}
            />
          </label>
          <label>
            Лимит запросов
            <input
              type="number"
              value={settings.requestLimit}
              onChange={(event) => patch({ requestLimit: Number(event.target.value) })}
            />
          </label>
        </div>
        <label>
          Модель OpenRouter
          <input value={settings.openRouterModel} onChange={(event) => patch({ openRouterModel: event.target.value })} />
        </label>
        <div className="info-box">
          Ключ OpenRouter хранится только в локальном `.env.local` и не попадает в браузер.
        </div>
        <label>
          Google Sheets ID
          <input value={settings.googleSheetsId} onChange={(event) => patch({ googleSheetsId: event.target.value })} />
        </label>
        <label>
          Запрещённые домены
          <textarea value={settings.blockedDomains} onChange={(event) => patch({ blockedDomains: event.target.value })} />
        </label>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Шаблон оценки</h2>
            <p>Короткие правила, чтобы оценка была понятной и не случайной.</p>
          </div>
        </div>
        <textarea
          className="large-textarea"
          value={settings.scoringTemplate}
          onChange={(event) => patch({ scoringTemplate: event.target.value })}
        />
        <div className="danger-box">
          <strong>Очистка данных</strong>
          <p>Удаляет лиды, задачи и журнал из браузера.</p>
          <button className="ghost-button danger" type="button" onClick={onResetData}>
            <RotateCcw size={16} />
            Очистить данные
          </button>
        </div>
      </div>
    </section>
  );
}
