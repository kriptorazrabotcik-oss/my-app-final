/**
 * Сервис для работы с AI провайдерами (с исправлениями)
 */

export interface AIProvider {
  name: 'openai' | 'gemini' | 'claude' | 'huggingface';
  displayName: string;
  model?: string;
}

export interface AISettings {
  provider: AIProvider['name'];
  apiKey: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

/**
 * Отправляет запрос к OpenAI
 */
export const callOpenAI = async (
  prompt: string,
  apiKey: string,
  model: string = 'gpt-4o-mini',
  temperature: number = 0.7,
  maxTokens: number = 3000
): Promise<string> => {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature,
      max_tokens: maxTokens,
    }),
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(`OpenAI ${response.status}: ${responseText}`);
  }

  try {
    const data = JSON.parse(responseText);
    return data.choices?.[0]?.message?.content || '';
  } catch (jsonErr) {
    console.error('Failed to parse OpenAI response:', responseText);
    throw new Error('Invalid JSON response from OpenAI API');
  }
};

/**
 * Отправляет запрос к Google Gemini через backend proxy (обходит CORS)
 */
export const callGemini = async (
  prompt: string,
  apiKey: string,
  temperature: number = 0.7,
  maxTokens: number = 3000
): Promise<string> => {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        apiKey,
        temperature,
        maxTokens,
      }),
    });

    const responseText = await response.text();

    if (!response.ok) {
      try {
        const errorData = JSON.parse(responseText);
        throw new Error(`Gemini Error: ${errorData.error || response.status}`);
      } catch {
        throw new Error(`Gemini Error ${response.status}: ${responseText}`);
      }
    }

    try {
      const data = JSON.parse(responseText);
      return data.text || '';
    } catch (jsonErr) {
      console.error('Failed to parse Gemini response:', responseText);
      throw new Error('Invalid JSON response from Gemini API');
    }
  } catch (err: any) {
    console.error('Gemini error:', err);
    throw err;
  }
};

/**
 * Отправляет запрос к Claude
 */
export const callClaude = async (
  prompt: string,
  apiKey: string,
  model: string = 'claude-3-haiku-20240307',
  temperature: number = 0.7,
  maxTokens: number = 3000
): Promise<string> => {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
      temperature,
    }),
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(`Claude ${response.status}: ${responseText}`);
  }

  try {
    const data = JSON.parse(responseText);
    return data.content?.[0]?.text || '';
  } catch (jsonErr) {
    console.error('Failed to parse Claude response:', responseText);
    throw new Error('Invalid JSON response from Claude API');
  }
};

/**
 * Парсит структурированный ответ в объект
 */
export const parseStructuredResponse = (text: string): Record<string, string> => {
  const sections: Record<string, string> = {};
  const regex = /\[([^\]]+)\]([\s\S]*?)(?=\[|$)/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const sectionName = match[1].trim();
    const sectionContent = match[2].trim();
    sections[sectionName] = sectionContent;
  }

  return sections;
};

/**
 * Генерирует примеры таблиц
 */
export const generateTableExamples = (topic: string): string[][] => {
  return [
    ['Показатель', '2022', '2023', '2024'],
    ['Значение 1', '100', '120', '150'],
    ['Значение 2', '80', '95', '110'],
    ['Значение 3', '20', '25', '40'],
  ];
};

/**
 * Генерирует улучшенный промпт
 */
export const buildAdvancedPrompt = (options: {
  topic: string;
  discipline: string;
  pages: number;
  tone: 'academic' | 'simple' | 'formal' | 'creative';
  includeExamples: boolean;
  includeBibliography: boolean;
  includeFigures: boolean;
  additionalRequirements: string;
  chapters: Array<{ title: string; pages: number }>;
  practicalPart?: string;
  academicLevel?: 'bachelor' | 'master' | 'phd';
}): string => {
  const toneDescriptions = {
    academic: 'Используй научный стиль с цитированиями',
    simple: 'Объясняй простыми словами',
    formal: 'Официально-деловой стиль',
    creative: 'Творческий подход в рамках темы',
  };

  const chaptersDesc = options.chapters
    .map((ch) => `    ${ch.title} - ${ch.pages} страниц`)
    .join('\n');

  return `ЗАДАЧА: Напиши ПОЛНУЮ курсовую работу ПО ГОСТ РФ (Р 7.0.97-2016).

КРИТИЧЕСКИ ВАЖНО:
⚠️ НАПИШИ ВСЕ РАЗДЕЛЫ ПОЛНОСТЬЮ! ВСЕ ГЛАВЫ!
⚠️ КАЖДЫЙ РАЗДЕЛ ДОЛЖЕН БЫТЬ ОЧЕНЬ ПОДРОБНЫМ (500+ СЛОВ МИНИМУМ)
⚠️ НЕ СОКРАЩАЙ И НЕ ПРОПУСКАЙ РАЗДЕЛЫ!

📋 ПАРАМЕТРЫ:
Тема: "${options.topic}"
Дисциплина: "${options.discipline}"
Объём: ${options.pages} страниц формата A4
Тип работы: ${options.academicLevel === 'master' ? 'Магистерская' : options.academicLevel === 'phd' ? 'Кандидатская' : 'Бакалаврская'} работа
Стиль: ${toneDescriptions[options.tone]}

📑 ОБЯЗАТЕЛЬНАЯ СТРУКТУРА (ПОЛНОСТЬЮ):

[ВВЕДЕНИЕ]
(1-1.5 строницы, 250-375 слов)
• Актуальность и значимость проблемы
• Объект и предмет исследования
• Цель работы
• Конкретные задачи (3-5)
• Методы и методология
• Теоретическая база

${chaptersDesc}

[ЗАКЛЮЧЕНИЕ]
(1-1.5 страницы, 250-375 слов)
• Основные выводы по каждой главе
• Достигнутые результаты
• Решённые задачи
• Практические рекомендации

${options.includeBibliography ? '[СПИСОК ЛИТЕРАТУРЫ]\n• Минимум 18 источников в формате ГОСТ\n• Учебники, статьи, монографии, ресурсы\n• Правильное оформление по ГОСТ Р 7.0.100-2018' : ''}

🔍 ТРЕБОВАНИЯ К КАЖДОМУ РАЗДЕЛУ:

ВВЕДЕНИЕ:
- Обоснуй актуальность темы для ${options.academicLevel === 'master' ? 'магистратуры' : options.academicLevel === 'phd' ? 'аспирантуры' : 'университета'}
- Чётко сформулируй цель и задачи
- Опиши объект и предмет
- Укажи методы исследования
- ${options.includeExamples ? 'Дай примеры проблем в этой области' : ''}

ОСНОВНЫЕ ГЛАВЫ:
- Каждая глава ПОЛНОСТЬЮ раскрывает свою тему
- Развёрнутые абзацы по 4-5 предложений
- ${options.includeExamples ? 'На каждую главу 2-3 конкретных примера из реальной практики' : ''}
- ${options.includeFigures ? 'Упомяни таблицы, диаграммы, схемы: "Таблица 1. Название таблицы показывает...", "Рис. 1. Блок-схема процесса..."' : ''}
- Логические переходы между абзацами
- Используй научную терминологию
- Минимум 500-700 слов на главу

ЗАКЛЮЧЕНИЕ:
- Кратко повтори основные выводы
- Оцени степень решения задач
- Предложи практическое применение
- Укажи перспективы развития темы

📐 ФОРМАТИРОВАНИЕ ПО ГОСТ:
✓ Межстрочный интервал 1.5
✓ Абзацный отступ (красная строка) 1.25 см в начале каждого абзаца
✓ Поля: сверху и снизу 2 см, слева 3 см, справа 1.5 см
✓ Размер шрифта 12 pt, Times New Roman или Arial
✓ Выравнивание по ширине
✓ Заголовки главных разделов ПРОПИСНЫМИ БУКВАМИ
✓ Список литературы - нумерованный список

${options.additionalRequirements ? `ДОПОЛНИТЕЛЬНЫЕ ТРЕБОВАНИЯ:\n${options.additionalRequirements}` : ''}

✍️ ФОРМАТ ОТВЕТА (СТРОГО):

[ВВЕДЕНИЕ]
    Первый абзац введения с красной строкой. Обоснуй актуальность проблемы. Предложи цель и задачи исследования. Определи объект и предмет. Опиши методологию...
    
    Второй абзац подробнее раскрывает цель работы и конкретные задачи.
    
    Третий абзац о методах и теоретической базе.

[${options.chapters[0]?.title.toUpperCase() || 'ГЛАВА 1'}]
    Начало первой главы с красной строки. Очень подробное описание проблемы и направлений исследования. Раскрой теоретические основы...
    
    Далее развёрнуто объясни ключевые концепции. ${options.includeExamples ? 'Приведи примеры.' : ''} ${options.includeFigures ? 'Упомяни таблицы.' : ''}
    
    (МИНИМУМ 500+ СЛОВ В ЭТОЙ ГЛАВЕ!)

[${options.chapters[1]?.title.toUpperCase() || 'ГЛАВА 2'}]
    Аналогично - очень подробный текст главы. Раскрой суть проблемы. ${options.includeExamples ? 'Добавь примеры.' : ''}
    
    (500+ СЛОВ)

[${options.chapters[2]?.title.toUpperCase() || 'ГЛАВА 3'}]
    Третья глава - заключительная часть исследования. Практическое применение. Выводы и рекомендации.
    
    (500+ СЛОВ)

[ЗАКЛЮЧЕНИЕ]
    Обобщение основных выводов из всех глав. Оценка результатов исследования. Перспективы применения полученных знаний.

${options.includeBibliography ? '[СПИСОК ЛИТЕРАТУРЫ]\n1. Автор А.А., Автор Б.Б. Название книги: подзаголовок. — М.: Издательство, 2023. — 350 с.\n2. Журнал, автор. Название статьи // Название журнала. — 2023. — № 5. — С. 45-60.\n... (минимум 18 источников)' : ''}

⚠️ ОЧЕНЬ ВАЖНО:
✓ ПИШИ ВСЕ РАЗДЕЛЫ ПОЛНОСТЬЮ, НЕ СОКРАЩАЙ!
✓ КАЖДЫЙ АБЗАЦ НАЧИНАЙ С ОТСТУПА (КРАСНОЙ СТРОКИ)
✓ ВСЕ ГЛАВЫ ПО ОЧЕРЕДИ, ВСЕ ПОЛНОСТЬЮ!
✓ ЕСЛИ ПРОСЯТ РИСУНКИ - УПОМЯНИ ИХ: "На рис. 2 видна динамика..."
✓ ЕСЛИ ПРОСЯТ ТАБЛИЦЫ - УПОМЯНИ ИХ: "Таблица 3 показывает..."
✓ МИНИМУМ 500 СЛОВ НА КАЖДУЮ ГЛАВУ!

НАЧНИ ПИСАТЬ ПОЛНУЮ КУРСОВУЮ РАБОТУ (ВСЕ РАЗДЕЛЫ):`;
};

/**
 * Комбинированный вызов нескольких AI для повышения качества
 */
export const callMultipleAI = async (
  prompt: string,
  providers: Array<{ name: 'openai' | 'gemini' | 'claude'; apiKey: string }>,
  temperature: number = 0.7
): Promise<{ provider: string; text: string }[]> => {
  const results = await Promise.allSettled(
    providers.map(async (p) => {
      let text = '';
      if (p.name === 'openai') {
        text = await callOpenAI(prompt, p.apiKey, 'gpt-4o-mini', temperature, 6000);
      } else if (p.name === 'gemini') {
        text = await callGemini(prompt, p.apiKey, temperature, 6000);
      } else if (p.name === 'claude') {
        text = await callClaude(prompt, p.apiKey, 'claude-3-haiku-20240307', temperature, 6000);
      }
      return { provider: p.name, text };
    })
  );

  return results
    .filter((r) => r.status === 'fulfilled')
    .map((r) => (r as PromiseFulfilledResult<any>).value);
};
