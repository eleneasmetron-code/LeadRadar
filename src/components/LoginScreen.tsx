import { LockKeyhole } from 'lucide-react';
import { useState } from 'react';

interface LoginScreenProps {
  onLogin: () => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [login, setLogin] = useState('local');
  const [password, setPassword] = useState('local123');
  const [error, setError] = useState('');

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expectedLogin = import.meta.env.VITE_ADMIN_LOGIN || 'local';
    const expectedPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'local123';

    if (login === expectedLogin && password === expectedPassword) {
      onLogin();
      return;
    }

    setError('Неверный логин или пароль');
  }

  return (
    <main className="login-screen">
      <section className="login-card">
        <div className="login-brand">
          <div className="brand-mark">LR</div>
          <div>
            <p>Lead Radar</p>
            <h1>Закрытая панель лидов</h1>
          </div>
        </div>
        <p className="login-copy">
          Локальный доступ уже заполнен. Панель работает с CSV, фильтрами, оценкой и экспортом.
        </p>
        <form className="login-form" onSubmit={submit}>
          <label>
            Логин
            <input value={login} onChange={(event) => setLogin(event.target.value)} />
          </label>
          <label>
            Пароль
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button" type="submit">
            <LockKeyhole size={18} />
            Войти
          </button>
        </form>
      </section>
    </main>
  );
}
