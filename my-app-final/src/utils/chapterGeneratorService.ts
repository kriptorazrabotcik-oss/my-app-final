/**
 * Сервис пошаговой генерации работы по главам
 */

export interface ChapterContent {
  title: string;
  content: string;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  progress: number;
  error?: string;
}

export interface GenerationSession {
  id: string;
  title: string;
  chapters: ChapterContent[];
  introduction: string;
  conclusion: string;
  bibliography: string;
  totalProgress: number;
  status: 'idle' | 'generating' | 'completed' | 'failed';
}

/**
 * Генерирует промпт для одной главы с полным контекстом
 */
export const buildChapterPrompt = (options: {
  chapterTitle: string;
  chapterNumber: number;
  totalChapters: number;
  topic: string;
  discipline: string;
  pages: number;
  tone: 'academic' | 'simple' | 'formal';
  includeExamples: boolean;
  includeFigures: boolean;
  previousContent?: string;
  nextChapters?: string[];
}): string => {
  const chapterPageCount = Math.floor(options.pages / options.totalChapters);

  return `ЗАДАЧА: Напиши ПОЛНОСТЬЮ ОДНУ ГЛАВУ курсовой работы.

КРИТИЧЕСКИ ВАЖНО:
⚠️ НАПИШИ ГЛАВУ ПОЛНОСТЬЮ, ОЧЕНЬ ПОДРОБНО!
⚠️ МИНИМУМ 1500+ слов (это ~6 страниц формата A4)!
⚠️ НЕ СОКРАЩАЙ, НЕ ПРОПУСКАЙ ИНФОРМАЦИЮ!
⚠️ КАЖДЫЙ АБЗАЦ -- С КРАСНОЙ СТРОКИ (отступ 1.25см)!

📋 ПАРАМЕТРЫ ГЛАВЫ:

Название работы: "${options.topic}"
Дисциплина: "${options.discipline}"
Глава ${options.chapterNumber} из ${options.totalChapters}: "${options.chapterTitle}"
Объём главы: ~${chapterPageCount} страниц
Общий объём: ${options.pages} страниц

🎯 ТРЕБОВАНИЯ К ГЛАВЕ:

${options.chapterNumber === 1 ? 
`ЭТО ПЕРВАЯ ГЛАВА - Теоретические основы:
• Определи ключевые понятия и термины
• Объясни историю и развитие темы
• Рассмотри разные подходы и точки зрения
• Приведи примеры из практики
• Укажи на проблемы и противоречия в области` 
: options.chapterNumber === options.totalChapters ?
`ЭТО ПОСЛЕДНЯЯ ГЛАВА - Практическое применение и выводы:
• Применение теории из предыдущих глав
• Практические рекомендации
• Критический анализ
• Перспективы развития темы
• Выводы по главе`
:
`ЭТА ГЛАВА - Развитие темы:
• Подробное раскрытие темы главы
• Связь с предыдущей главой
• Самостоятельные примеры
• Анализ основных аспектов`
}

📝 СТРУКТУРА ГЛАВЫ (СТРОГО):

[НАЧАЛО ГЛАВЫ ${options.chapterNumber}]

Вводный параграф (100-150 слов):
    Начни с красной строки. Объясни, о чём эта глава. Дай обзор основных идей, которые будут раскрыты. Укажи на связь с предыдущей главой (если не первая).

Основные подразделы (500+ слов каждый):
    Раздел 1.
    Первый абзац. С красной строки. Введи первую идею. 
    
    Второй абзац. С красной строки. Развивай первую идею.
    
    Третий абзац. С красной строки. ${options.includeExamples ? 'Приведи конкретный пример.' : 'Объясни применение.'}
    
    ${options.includeFigures ? 'Четвёртый абзац. Упомяни таблицу или диаграмму: "На рис. 2.1 показано..." или "Таблица 2.1 демонстрирует..."' : ''}

    Раздел 2.
    Аналогично, очень подробно раскрой второй важный аспект. (500+ слов)

    Раздел 3.
    Если есть - третий важный аспект. (500+ слов)

Заключение главы (100-150 слов):
    С красной строки. Кратко подведи итог главы. Объясни связь между подразделами. Укажи на переход к следующей главе (если не последняя).

[КОНЕЦ ГЛАВЫ ${options.chapterNumber}]

🔍 ТРЕБОВАНИЯ К ТЕКСТУ:

FORMAT:
✓ Каждый абзац НАЧИНАЕТСЯ С КРАСНОЙ СТРОКИ (отступ)
✓ Межстрочный интервал 1.5
✓ Выравнивание по ширине
✓ Размер шрифта 12pt
✓ Times New Roman или Arial

СОДЕРЖАНИЕ:
✓ Используй научный стиль (${options.tone === 'academic' ? 'академический' : options.tone === 'formal' ? 'официально-деловой' : 'простой'})
✓ Профессиональная терминология
✓ Логичная структура
✓ Переходы между идеями
✓ Примеры и иллюстрации (${options.includeExamples ? 'обязательно' : 'где уместно'})
✓ МИНИМУМ 1500 СЛОВ НА ВСЮ ГЛАВУ!

ПРИМЕРЫ ПРАВИЛЬНОГО ФОРМАТИРОВАНИЯ:

    Первый абзац главы. Это очень важный абзац, который вводит читателя в тему. Он должен быть информативным и интересным. Начинается с красной строки, как и все остальные абзацы в данной работе.
    
    Второй абзац продолжает развивать мысль. В нём могут быть определения, примеры, или ссылки на исследования. Каждое предложение логично связано с предыдущим.
    
    Третий абзац содержит пример, который иллюстрирует вышесказанное. Например, если речь идёт об экономике, можно привести конкретный пример из реальной жизни.

ТАБЛИЦЫ И РИСУНКИ (если требуются):
Упоминай их так: "На рис. 2.1 представлены результаты анализа..." или "Согласно таблице 2.1, показатели составляют..."

КРИТЕРИИ КАЧЕСТВА:
✓ Текст звучит естественно, без признаков AI
✓ Логичная аргументация
✓ Достаточный объём информации
✓ Правильная грамматика
✓ Правильная пунктуация

НАПИШИ ПОЛНУЮ И ПОДРОБНУЮ ГЛАВУ ПРЯМО СЕЙЧАС!`;
};

/**
 * Вставляет красную строку в текст
 */
export const insertParagraphIndents = (text: string): string => {
  const lines = text.split('\n');
  return lines
    .map((line) => {
      // Если строка не пустая и не начинается со спецсимволов
      if (line.trim() && !line.match(/^\s*[\[\]\-\*\d+\.]/)) {
        // Добавь отступ (4 пробела = 1.25см в документе)
        return '    ' + line;
      }
      return line;
    })
    .join('\n');
};

/**
 * Парсит главу из ответа AI
 */
export const parseChapterResponse = (text: string, chapterNumber: number): ChapterContent => {
  const chapterMatch = text.match(/\[НАЧАЛО ГЛАВЫ \d+\]([\s\S]*?)\[КОНЕЦ ГЛАВЫ \d+\]/);
  const content = chapterMatch ? chapterMatch[1].trim() : text;

  return {
    title: `Глава ${chapterNumber}`,
    content: insertParagraphIndents(content),
    status: 'completed',
    progress: 100,
  };
};

/**
 * Создаёт пустую сессию генерации
 */
export const createGenerationSession = (
  title: string,
  chapterTitles: string[]
): GenerationSession => {
  return {
    id: `session_${Date.now()}`,
    title,
    chapters: chapterTitles.map((title, idx) => ({
      title,
      content: '',
      status: 'pending',
      progress: 0,
    })),
    introduction: '',
    conclusion: '',
    bibliography: '',
    totalProgress: 0,
    status: 'idle',
  };
};

/**
 * Собирает полный документ из всех частей
 */
export const assembleDocument = (session: GenerationSession): string => {
  let doc = '';

  if (session.introduction) {
    doc += '[ВВЕДЕНИЕ]\n' + session.introduction + '\n\n';
  }

  session.chapters.forEach((chapter, idx) => {
    if (chapter.content) {
      doc += `[ГЛАВА ${idx + 1}. ${chapter.title.toUpperCase()}]\n`;
      doc += chapter.content + '\n\n';
    }
  });

  if (session.conclusion) {
    doc += '[ЗАКЛЮЧЕНИЕ]\n' + session.conclusion + '\n\n';
  }

  if (session.bibliography) {
    doc += '[СПИСОК ЛИТЕРАТУРЫ]\n' + session.bibliography + '\n';
  }

  return doc;
};

/**
 * Вычисляет прогресс генерации
 */
export const calculateProgress = (session: GenerationSession): number => {
  const allItems = [
    session.introduction ? 1 : 0,
    ...session.chapters.map((c) => (c.status === 'completed' ? 1 : 0)),
    session.conclusion ? 1 : 0,
    session.bibliography ? 1 : 0,
  ];

  const completed = allItems.filter((item) => item === 1).length;
  const total = allItems.length;

  return Math.round((completed / total) * 100);
};
