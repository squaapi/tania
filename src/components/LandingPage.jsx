import React from 'react';
import {
  FileText,
  AlertTriangle,
  BarChart3,
  Mic,
  ShieldCheck,
  Download,
  Sun,
  Moon,
  ArrowRight,
} from 'lucide-react';
import TaniaLogoMark from './TaniaLogo';

const FEATURES = [
  {
    icon: FileText,
    tint: 'indigo',
    title: 'Автоматско читање',
    desc: 'Фактурите се препознаваат без рачно препишување.',
  },
  {
    icon: AlertTriangle,
    tint: 'amber',
    title: 'AI ознаки за ДДВ',
    desc: 'Сомнителните ставки се издвојуваат за проверка.',
  },
  {
    icon: BarChart3,
    tint: 'magenta',
    title: 'Преглед по категории',
    desc: 'Трошоците се групирани и прикажани графички.',
  },
  {
    icon: Mic,
    tint: 'emerald',
    title: 'Транскрипција',
    desc: 'Аудио снимки стануваат текст за пребарување.',
  },
  {
    icon: ShieldCheck,
    tint: 'emerald',
    title: 'PII заштита',
    desc: 'Личните податоци се штитат пред обработка.',
  },
  {
    icon: Download,
    tint: 'indigo',
    title: 'Извештаи',
    desc: 'Подготвен извештај за преземање со еден клик.',
  },
];

const STEPS = [
  {
    num: '01',
    accent: 'indigo',
    title: 'Прикачете',
    desc: 'Додадете фактури во заедничкиот простор.',
  },
  {
    num: '02',
    accent: 'amber',
    title: 'AI анализира',
    desc: 'ДДВ се пресметува, а ризиците се означуваат.',
  },
  {
    num: '03',
    accent: 'emerald',
    title: 'Преземете',
    desc: 'Прегледајте ознаки и извадете извештај.',
  },
];

export default function LandingPage({ onEnterWorkspace, theme, onToggleTheme }) {
  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="landing-page">
      {/* Soft pastel atmospheric mesh blobs */}
      <div className="landing-mesh" aria-hidden="true">
        <div className="mesh-blob mesh-1" />
        <div className="mesh-blob mesh-2" />
        <div className="mesh-blob mesh-3" />
        <div className="mesh-blob mesh-4" />
      </div>

      {/* Top Sticky Navbar */}
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <div className="landing-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} role="button" tabIndex={0}>
            <TaniaLogoMark size={30} />
            <span className="landing-brand-name">Tania</span>
          </div>

          <nav className="landing-nav-links">
            <button type="button" className="landing-nav-link" onClick={() => scrollTo('features')}>
              Функции
            </button>
            <button type="button" className="landing-nav-link" onClick={() => scrollTo('how-it-works')}>
              Како работи
            </button>
            <button
              type="button"
              className="icon-btn landing-theme-btn"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Темен режим' : 'Светол режим'}
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            <button type="button" className="landing-nav-cta" onClick={onEnterWorkspace}>
              Отвори простор
            </button>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="landing-main">
        <section className="landing-hero landing-container">
          <div className="landing-badge">
            <span className="landing-badge-dot" />
            <span>Заштита на лични податоци вклучена</span>
          </div>

          <h1 className="landing-h1">
            Фактурите под контрола.
            <br />
            <span className="landing-gradient-text">ДДВ без изненади.</span>
          </h1>

          <p className="landing-lead">
            Прикачете фактури — AI ги чита, ги групира по категорија и означува што треба да се провери пред ДДВ пријавата.
          </p>

          <div className="landing-hero-actions">
            <button type="button" className="landing-btn-gradient" onClick={onEnterWorkspace}>
              <span>Започни бесплатно</span>
              <ArrowRight size={15} />
            </button>
            <button type="button" className="landing-btn-ghost" onClick={() => scrollTo('how-it-works')}>
              Како работи
            </button>
          </div>

          {/* Interactive Browser Preview Card */}
          <div className="landing-preview-card" onClick={onEnterWorkspace} role="button" tabIndex={0} title="Отвори го работниот простор">
            <div className="landing-preview-bar">
              <div className="landing-dots">
                <span className="dot-r" />
                <span className="dot-y" />
                <span className="dot-g" />
              </div>
              <span className="mono landing-preview-tag">живи податоци · VEZILKA AI</span>
            </div>

            <div className="landing-preview-kpis">
              <div className="landing-pkpi">
                <div className="landing-pkpi-lbl">Вкупни обврски</div>
                <div className="landing-pkpi-val tabular">594.243</div>
              </div>
              <div className="landing-pkpi">
                <div className="landing-pkpi-lbl">Основица</div>
                <div className="landing-pkpi-val tabular">518.850</div>
              </div>
              <div className="landing-pkpi">
                <div className="landing-pkpi-lbl">Пресметан ДДВ</div>
                <div className="landing-pkpi-val tabular">81.750</div>
              </div>
              <div className="landing-pkpi is-amber">
                <div className="landing-pkpi-lbl">За проверка · 3 ознаки</div>
                <div className="landing-pkpi-val tabular">270.923</div>
              </div>
            </div>

            <div className="landing-preview-charts">
              <div className="landing-pbox">
                <div className="landing-pbox-title">Движење на трошоци</div>
                <svg viewBox="0 0 320 92" className="landing-spark-svg">
                  <defs>
                    <linearGradient id="lpLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#4F46E5" />
                      <stop offset="60%" stopColor="#9333EA" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                  <line x1="8" y1="22" x2="312" y2="22" stroke="var(--outline-variant)" strokeDasharray="3 3" />
                  <line x1="8" y1="54" x2="312" y2="54" stroke="var(--outline-variant)" strokeDasharray="3 3" />
                  <path
                    d="M 12 42 L 50 70 L 92 52 L 132 76 L 176 62 L 222 22 L 266 60 L 308 66"
                    fill="none"
                    stroke="url(#lpLineGrad)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="308" cy="66" r="4" fill="#10B981" />
                </svg>
              </div>

              <div className="landing-pbox">
                <div className="landing-pbox-title">По категорија</div>
                <div className="landing-pcats">
                  <div className="landing-pcat-row">
                    <div className="landing-pcat-meta">
                      <span>Логистика и возен парк</span>
                      <span className="tabular">208.860</span>
                    </div>
                    <div className="landing-pcat-track">
                      <div className="landing-pcat-fill fill-indigo" style={{ width: '74%' }} />
                    </div>
                  </div>
                  <div className="landing-pcat-row">
                    <div className="landing-pcat-meta">
                      <span>ИТ и облак</span>
                      <span className="tabular">181.140</span>
                    </div>
                    <div className="landing-pcat-track">
                      <div className="landing-pcat-fill fill-magenta" style={{ width: '61%' }} />
                    </div>
                  </div>
                  <div className="landing-pcat-row">
                    <div className="landing-pcat-meta">
                      <span>Правни и советодавни</span>
                      <span className="tabular">128.620</span>
                    </div>
                    <div className="landing-pcat-track">
                      <div className="landing-pcat-fill fill-emerald" style={{ width: '44%' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="landing-section landing-container">
          <div className="landing-eyebrow">ФУНКЦИИ</div>
          <h2 className="landing-h2">
            Сè што ви треба за контрола
            <br />
            на фактурите
          </h2>

          <div className="landing-features-grid">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="landing-feature-card">
                  <div className={`landing-icon-box tint-${feat.tint}`}>
                    <Icon size={17} />
                  </div>
                  <h3 className="landing-card-title">{feat.title}</h3>
                  <p className="landing-card-desc">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="landing-section landing-container">
          <div className="landing-eyebrow">КАКО РАБОТИ</div>
          <h2 className="landing-h2">Три чекори до јасна слика</h2>

          <div className="landing-steps-grid">
            {STEPS.map((st) => (
              <div key={st.num} className="landing-step-card">
                <div className={`landing-step-num accent-${st.accent} mono`}>{st.num}</div>
                <h3 className="landing-card-title">{st.title}</h3>
                <p className="landing-card-desc">{st.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="landing-cta-section landing-container">
          <h2 className="landing-h2">
            Подгответе ја следната ДДВ
            <br />
            пријава со сигурност
          </h2>
          <p className="landing-cta-sub">Започнете со вашите први фактури уште денес.</p>
          <button type="button" className="landing-btn-gradient" onClick={onEnterWorkspace}>
            <span>Отвори работен простор</span>
            <ArrowRight size={15} />
          </button>
        </section>
      </main>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <span>© 2026 Tania · Суверен македонски AI простор на VEZILKA</span>
          <div className="landing-footer-links">
            <button type="button" className="landing-footer-link" onClick={() => scrollTo('features')}>
              Функции
            </button>
            <button type="button" className="landing-footer-link" onClick={() => scrollTo('how-it-works')}>
              Како работи
            </button>
            <button type="button" className="landing-footer-link" onClick={onEnterWorkspace}>
              Отвори апликација
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
