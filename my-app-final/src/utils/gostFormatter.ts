/**
 * Форматер курсовой по ГОСТ Р 7.0.97-2016
 */

export interface GOSTChapter {
  number: number;
  title: string;
  content: string;
  subsections?: GOSTSubsection[];
}

export interface GOSTSubsection {
  number: string;
  title: string;
  content: string;
}

export interface GOSTDocument {
  title: string;
  author: string;
  discipline: string;
  university: string;
  year: number;
  tableOfContents: string[];
  introduction: string;
  chapters: GOSTChapter[];
  conclusion: string;
  bibliography: Bibliography[];
  appendix?: string;
}

export interface Bibliography {
  id: number;
  author: string;
  title: string;
  publisher?: string;
  year?: number;
  url?: string;
  accessDate?: string;
}

/**
 * Форматирует текст как страницы (примерно 250 слов/страница по ГОСТ)
 */
export const wordsToPages = (words: number): number => {
  return Math.ceil(words / 250);
};

/**
 * Генерирует оглавление по ГОСТ
 */
export const generateTableOfContents = (chapters: GOSTChapter[]): string => {
  let toc = 'СОДЕРЖАНИЕ\n\n';
  toc += 'Введение ............................................................... 3\n';

  let page = 4;
  chapters.forEach((ch) => {
    toc += `${ch.number}. ${ch.title.toUpperCase()} ${'.'.repeat(50 - ch.title.length)} ${page}\n`;
    page += 3; // примерно 3 страницы на главу
    if (ch.subsections) {
      ch.subsections.forEach((sub) => {
        toc += `  ${sub.number}. ${sub.title} ${'.'.repeat(45 - sub.title.length)} ${page}\n`;
        page += 1;
      });
    }
  });

  toc += `\nЗаключение ${'.'.repeat(55)} ${page}\n`;
  toc += `Список использованных источников ${'.'.repeat(28)} ${page + 2}\n`;

  return toc;
};

/**
 * Форматирует введение по ГОСТ
 */
export const formatIntroduction = (
  topic: string,
  relevance: string,
  objective: string,
  tasks: string[]
): string => {
  let intro = 'ВВЕДЕНИЕ\n\n';
  intro += `Актуальность: ${relevance}\n\n`;
  intro += `Тема: "${topic}"\n\n`;
  intro += `Целью работы является ${objective}\n\n`;
  intro += 'Для достижения цели необходимо решить следующие задачи:\n';
  tasks.forEach((task, idx) => {
    intro += `${idx + 1}. ${task}\n`;
  });
  intro += '\nОбъект исследования: ________________\n';
  intro += 'Предмет исследования: ________________\n';
  intro += 'Метод исследования: ________________\n';

  return intro;
};

/**
 * Форматирует заключение по ГОСТ
 */
export const formatConclusion = (
  mainFindings: string[],
  recommendations: string[]
): string => {
  let conclusion = 'ЗАКЛЮЧЕНИЕ\n\n';
  conclusion += 'На основе проведённого анализа можно сделать следующие выводы:\n\n';

  mainFindings.forEach((finding) => {
    conclusion += `• ${finding}\n`;
  });

  if (recommendations.length > 0) {
    conclusion += '\n\nРекомендации:\n';
    recommendations.forEach((rec) => {
      conclusion += `• ${rec}\n`;
    });
  }

  return conclusion;
};

/**
 * Форматирует библиографию по ГОСТ Р 7.0.100-2018
 */
export const formatBibliography = (sources: Bibliography[]): string => {
  let bib = 'СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ\n\n';

  sources.forEach((source) => {
    const entry = source.author
      ? `${source.author}. ${source.title}`
      : source.title;
    bib += `${source.id}. ${entry}`;

    if (source.publisher) {
      bib += ` / ${source.publisher}`;
    }
    if (source.year) {
      bib += `, ${source.year}`;
    }
    if (source.url) {
      bib += ` – ${source.url}`;
      if (source.accessDate) {
        bib += ` (дата обращения: ${source.accessDate})`;
      }
    }
    bib += '.\n';
  });

  return bib;
};

/**
 * Форматирует название по ГОСТ (все прописные)
 */
export const formatTitle = (title: string): string => {
  return title.toUpperCase();
};

/**
 * Генерирует титульный лист по ГОСТ
 */
export const generateTitlePage = (
  university: string,
  faculty: string,
  discipline: string,
  title: string,
  author: string,
  year: number,
  supervisor: string = 'Научный руководитель'
): string => {
  const space = (n: number) => '\n'.repeat(n);
  return `
═══════════════════════════════════════════════════════════
${university}
${faculty}
═══════════════════════════════════════════════════════════

${space(3)}

КУРСОВАЯ РАБОТА

по дисциплине "${discipline}"

${space(2)}

на тему: "${formatTitle(title)}"

${space(3)}

Выполнила: ${author}
Группа: _______

${supervisor}: _______________

${space(2)}

${university.split(',')[0]} – ${year}
`;
};

/**
 * Добавляет нумерацию страниц в текст
 */
export const addPageNumbers = (text: string): string => {
  const lines = text.split('\n');
  const pageSize = 30; // примерно 30 строк на страницу
  let currentPage = 1;
  let lineCount = 0;

  return lines
    .map((line) => {
      lineCount++;
      if (lineCount >= pageSize) {
        lineCount = 0;
        currentPage++;
        return line + '\n\n' + ' '.repeat(50) + currentPage;
      }
      return line;
    })
    .join('\n');
};

/**
 * Проверяет соответствие ГОСТ РФ
 */
export const validateGOST = (text: string): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // Проверка структуры
  if (!text.includes('ВВЕДЕНИЕ')) errors.push('Отсутствует введение');
  if (!text.includes('ЗАКЛЮЧЕНИЕ')) errors.push('Отсутствует заключение');
  if (!text.includes('СПИСОК')) errors.push('Отсутствует список источников');

  // Проверка форматирования
  const titleRegex = /[А-ЯA-Z]{10,}/g;
  const titles = text.match(titleRegex) || [];
  if (titles.length < 3) errors.push('Мало заголовков (ГОСТ требует структурированный документ)');

  // Проверка объёма
  const wordCount = text.split(/\s+/).length;
  if (wordCount < 3000) errors.push(`Малый объём (${wordCount} слов, рекомендуется минимум 3000)`);

  return {
    valid: errors.length === 0,
    errors,
  };
};
