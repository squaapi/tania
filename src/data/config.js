export const EXTENSIONS_META = [
  {
    id: 'dashboard',
    label: 'Преглед',
    description:
      'Жив преглед на финансиски обврски, пресметан ДДВ, распределба по категории и ревизиски ознаки во МКД директно од SQLite базата.',
    tier: 'Основен простор',
  },
  {
    id: 'audit',
    label: 'Ревизија',
    description:
      'Македонски OCR (paddleocr-v8 / dots.mocr), gliner-ner PII заштита со анонимизиран преземач, цитиран RAG разговор и Бизнис Табла со безбеден SELECT SQL.',
    tier: 'Бизнис Табла и OCR',
  },
  {
    id: 'customer-care',
    label: 'Корисничка поддршка',
    description:
      'Тимска редица за барања поврзана со архивата и еднолиниски <script> веб-чет додаток со автоматска PII заштита.',
    tier: 'Фаза 2 Додаток',
  },
  {
    id: 'transcribe',
    label: 'Транскрипција',
    description:
      'Whisper транскрипција на аудио снимки, gliner-ner PII маскирање, AI препознавање на улоги и трајно зачувување на датотеки.',
    tier: 'Whisper и Улоги',
  },
];

export const DEPT_LABELS = {
  CLOUD: 'ИТ и Облак',
  LOGIS: 'Логистика и Возен парк',
  LEGAL: 'Правни и Советодавни',
  UTIL: 'Енергија и Режии',
  OTHER: 'Останато',
};

const MK_DAYS = ['Нед', 'Пон', 'Вто', 'Сре', 'Чет', 'Пет', 'Саб'];
const MK_MONTHS = ['јан', 'фев', 'мар', 'апр', 'мај', 'јун', 'јул', 'авг', 'сеп', 'окт', 'ное', 'дек'];

export function formatMkDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const wd = MK_DAYS[d.getDay()] || '';
  const day = String(d.getDate()).padStart(2, '0');
  const mon = MK_MONTHS[d.getMonth()] || '';
  return `${wd}, ${day} ${mon} ${d.getFullYear()}`;
}

export function pluralMk(count, singular, plural) {
  const n = Math.abs(Number(count) || 0);
  if (n % 10 === 1 && n % 100 !== 11) return `${n} ${singular}`;
  return `${n} ${plural}`;
}

export function formatMkd(num) {
  const n = Math.round(Number(num) || 0);
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
