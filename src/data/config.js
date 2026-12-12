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
      'Whisper транскрипција на аудио снимки, gliner-ner PII маскирање, AI препознавање на улоги и трајно зачувување на датотеки во .stack-data/transcripts/.',
    tier: 'Whisper и Улоги',
  },
];

export const DEPT_LABELS = {
  CLOUD: 'ИТ и Облак',
  LOGIS: 'Логистика',
  LEGAL: 'Правни услуги',
  UTIL: 'Енергија и Режии',
  OTHER: 'Останато',
};

export function formatMkd(num) {
  return new Intl.NumberFormat('mk-MK').format(Math.round(Number(num) || 0));
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
