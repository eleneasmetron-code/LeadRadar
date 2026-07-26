import { FileUp, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import type { CsvCompanyRow } from '../types';
import { parseCsv } from '../services/csvService';

interface ImportPageProps {
  isProcessing: boolean;
  onImport: (rows: CsvCompanyRow[]) => void;
}

const sampleCsv = 'name,website,city,country,niche,phone,email,sourceUrl,description,address';

export function ImportPage({ isProcessing, onImport }: ImportPageProps) {
  const [text, setText] = useState(sampleCsv);
  const [message, setMessage] = useState('');

  function submit() {
    const rows = parseCsv(text);
    if (rows.length === 0) {
      setMessage('CSV не распознан. Проверь заголовки и строки.');
      return;
    }

    setMessage(`Импортировано строк: ${rows.length}. Запускаю обработку.`);
    onImport(rows);
  }

  function readFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result ?? ''));
      setMessage(`Файл "${file.name}" загружен.`);
    };
    reader.readAsText(file);
  }

  return (
    <section className="two-column">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Импорт CSV</h2>
            <p>Загрузи список компаний, а сервис проверит признаки и отметит дубли.</p>
          </div>
          <FileUp size={22} />
        </div>
        <label className="file-drop">
          <input type="file" accept=".csv,text/csv" onChange={(event) => event.target.files?.[0] && readFile(event.target.files[0])} />
          <span>Выбрать CSV-файл</span>
          <small>Или вставь данные в поле справа.</small>
        </label>
        <button className="primary-button" type="button" onClick={submit} disabled={isProcessing}>
          <WandSparkles size={18} />
          Обработать CSV
        </button>
        {message && <div className="info-box">{message}</div>}
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Данные</h2>
            <p>Нужны заголовки: name, website, city, country, niche, phone, email, sourceUrl, description, address.</p>
          </div>
        </div>
        <textarea className="csv-textarea" value={text} onChange={(event) => setText(event.target.value)} />
      </div>
    </section>
  );
}
