import { Download, FileSpreadsheet } from 'lucide-react';
import type { Lead } from '../types';

interface ExportPageProps {
  allCount: number;
  selectedCount: number;
  filteredCount: number;
  interestingCount: number;
  onExport: (mode: 'all' | 'selected' | 'filtered' | 'interesting') => void;
}

export function ExportPage({ allCount, selectedCount, filteredCount, interestingCount, onExport }: ExportPageProps) {
  return (
    <section className="page-grid">
      <div className="hero-panel export-hero">
        <div>
          <h2>Чистая выгрузка без лишнего мусора</h2>
          <p>CSV создаётся с русскими буквами, оценкой, причиной, предложением и комментарием менеджера.</p>
        </div>
        <FileSpreadsheet size={48} />
      </div>

      <div className="export-grid">
        <ExportCard title="Все лиды" count={allCount} onClick={() => onExport('all')} />
        <ExportCard title="Выбранные" count={selectedCount} onClick={() => onExport('selected')} />
        <ExportCard title="Текущий фильтр" count={filteredCount} onClick={() => onExport('filtered')} />
        <ExportCard title="Интересные" count={interestingCount} onClick={() => onExport('interesting')} />
      </div>

      <div className="wide-panel">
        <h3>Google Sheets</h3>
        <p>
          В первой версии экспорт в таблицу Google оставлен как расширение. CSV уже закрывает обязательный сценарий и не требует
          платных сервисов.
        </p>
      </div>
    </section>
  );
}

interface ExportCardProps {
  title: string;
  count: number;
  onClick: () => void;
}

function ExportCard({ title, count, onClick }: ExportCardProps) {
  return (
    <article className="export-card">
      <span>{count}</span>
      <strong>{title}</strong>
      <button className="primary-button" type="button" onClick={onClick} disabled={count === 0}>
        <Download size={17} />
        Скачать CSV
      </button>
    </article>
  );
}
