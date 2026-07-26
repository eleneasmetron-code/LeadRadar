import { AlertTriangle, CheckCircle2, Download, Mail, Phone, Target, type LucideIcon, Users } from 'lucide-react';
import type { Lead, LogEntry, SearchTask } from '../types';

interface OverviewPageProps {
  leads: Lead[];
  tasks: SearchTask[];
  logs: LogEntry[];
}

export function OverviewPage({ leads, tasks, logs }: OverviewPageProps) {
  const interesting = leads.filter((lead) => lead.leadStatus === 'interesting').length;
  const withEmail = leads.filter((lead) => lead.email).length;
  const withPhone = leads.filter((lead) => lead.phone).length;
  const noWebsite = leads.filter((lead) => !lead.signals.hasWebsite).length;
  const oldSites = leads.filter((lead) => lead.signals.staleContent).length;
  const exported = leads.filter((lead) => lead.leadStatus === 'exported').length;
  const errors = logs.filter((log) => log.level === 'error' || log.level === 'warning').length;
  const completed = tasks.filter((task) => task.status === 'completed' || task.status === 'completed-with-errors').length;
  const distribution = [0, 20, 40, 60, 80].map((from) => ({
    label: `${from}-${from + 19}`,
    count: leads.filter((lead) => lead.score >= from && lead.score < from + 20).length,
  }));
  const maxDistribution = Math.max(1, ...distribution.map((item) => item.count));

  return (
    <section className="page-grid">
      <div className="hero-panel">
        <div>
          <h2>Карта возможностей для веб-студии</h2>
          <p>
            Яркий рабочий инструмент для портфолио: собирает компании, проверяет открытые признаки сайта и помогает выбрать,
            кому можно предложить сайт или улучшение.
          </p>
        </div>
        <div className="hero-meter">
          <span>Средняя оценка</span>
          <strong>{leads.length ? Math.round(leads.reduce((sum, lead) => sum + lead.score, 0) / leads.length) : 0}</strong>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard icon={Users} label="Всего лидов" value={leads.length} />
        <StatCard icon={Target} label="Интересных" value={interesting} />
        <StatCard icon={Mail} label="С email" value={withEmail} />
        <StatCard icon={Phone} label="С телефоном" value={withPhone} />
        <StatCard icon={AlertTriangle} label="Без сайта" value={noWebsite} />
        <StatCard icon={CheckCircle2} label="Старые сайты" value={oldSites} />
        <StatCard icon={Download} label="Экспортировано" value={exported} />
        <StatCard icon={CheckCircle2} label="Задач выполнено" value={completed} />
      </div>

      <div className="wide-panel">
        <div className="panel-heading">
          <div>
            <h3>Распределение оценок</h3>
            <p>Простая сводка, чтобы сразу видеть качество списка.</p>
          </div>
          <span className="soft-chip">Ошибок и предупреждений: {errors}</span>
        </div>
        <div className="score-chart">
          {distribution.map((item) => (
            <div className="chart-row" key={item.label}>
              <span>{item.label}</span>
              <div>
                <i style={{ width: `${Math.max(8, (item.count / maxDistribution) * 100)}%` }} />
              </div>
              <strong>{item.count}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: number;
}

function StatCard({ icon: Icon, label, value }: StatCardProps) {
  return (
    <article className="stat-card">
      <span>
        <Icon size={18} />
      </span>
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}
