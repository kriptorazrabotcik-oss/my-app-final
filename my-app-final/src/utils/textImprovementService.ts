/**
 * Сервис AI проверки и улучшения текста
 */

export interface TextQualityAnalysis {
  score: number; // 0-100
  issues: string[];
  suggestions: string[];
  wordCount: number;
  readability: 'hard' | 'medium' | 'easy';
  academicLevel: 'low' | 'medium' | 'high';
}

export interface ImprovementRequest {
  text: string;
  aspect: 'grammar' | 'clarity' | 'academic' | 'flow' | 'all';
  tone: 'academic' | 'formal' | 'simple';
  targetLength?: number;
}

/**
 * Строит промпт для проверки текста на качество
 */
export const buildQualityCheckPrompt = (text: string): string => {
  return `ЗАДАЧА: Проанализируй качество этого ТЕКСТА курсовой работы.

ТЕКСТ ДЛЯ АНАЛИЗА:
"""
${text.substring(0, 2000)}
"""

ПРОАНАЛИЗИРУЙ СЛЕДУЮЩЕЕ:

1. ГРАММАТИКА И ПУНКТУАЦИЯ:
   - Ошибки в использовании времён
   - Неправильное согласование
   - Ошибки в пунктуации

2. ЯСНОСТЬ И ПОНЯТНОСТЬ:
   - Слишком сложные конструкции
   - Неясные выражения
   - Неполные предложения

3. АКАДЕМИЧНОСТЬ:
   - Научный стиль
   - Профессиональная терминология
   - Формальность

4. ЛОГИКА И СВЯЗНОСТЬ:
   - Логические переходы между идеями
   - Связность текста
   - Структурированность

5. ОБЪЁМ И ДЕТАЛИЗАЦИЯ:
   - Достаточно ли информации
   - Развёрнутость абзацев
   - Примеры и иллюстрации

ФОРМАТ ОТВЕТА (СТРОГО):

ОЦЕНКА: X/100

НАЙДЕННЫЕ ОШИБКИ:
1. [Тип ошибки] - описание
2. [Тип ошибки] - описание

ПРЕДЛОЖЕНИЯ ПО УЛУЧШЕНИЮ:
1. Сделай это лучше: [описание]
2. Рекомендуется: [описание]

ХАРАКТЕРИСТИКИ ТЕКСТА:
- Количество слов: [число]
- Сложность: [easy/medium/hard]
- Уровень академичности: [low/medium/high]

Проанализируй и дай оценку!`;
};

/**
 * Строит промпт для улучшения текста
 */
export const buildTextImprovementPrompt = (request: ImprovementRequest): string => {
  const aspectDescriptions = {
    grammar:
      'исправь грамматические и пунктуационные ошибки, улучши синтаксис',
    clarity: 'сделай текст более ясным и понятным, упрости конструкции',
    academic:
      'сделай текст более академичным, добавь научной терминологии, повысь формальность',
    flow: 'улучши логику и связность, добавь переходов между идеями',
    all: 'комплексно переработай текст: исправь ошибки, улучши ясность, добавь академичности, улучши логику',
  };

  return `ЗАДАЧА: Улучши текст курсовой работы.

ИСХОДНЫЙ ТЕКСТ:
"""
${request.text.substring(0, 3000)}
"""

ТРЕБУЕТСЯ:
${aspectDescriptions[request.aspect]}

СТИЛЬ: ${request.tone === 'academic' ? 'Академический (научный)' : request.tone === 'formal' ? 'Формальный (официально-деловой)' : 'Простой (доступный)'}

${request.targetLength ? `ЦЕЛЕВАЯ ДЛИНА: примерно ${request.targetLength} слов` : ''}

ТРЕБОВАНИЯ К УЛУЧШЕННОМУ ТЕКСТУ:
✓ Все абзацы начинаются с красной строки (отступ 1.25см = 4 пробела)
✓ Сохраняется логика и содержание оригинала
✓ Улучшается качество языка и стиля
✓ Добавляются детали где нужно
✓ Удаляются лишние повторения
✓ Улучшается читаемость

ВЫДАЙ ПОЛНОСТЬЮ ПЕРЕРАБОТАННЫЙ ТЕКСТ!`;
};

/**
 * Парсит оценку качества из ответа AI
 */
export const parseQualityAnalysis = (text: string): TextQualityAnalysis => {
  // Ищем оценку
  const scoreMatch = text.match(/ОЦЕНКА:\s*(\d+)\s*\/?\s*100?/i);
  const score = scoreMatch ? parseInt(scoreMatch[1]) : 0;

  // Ищем ошибки
  const errorsMatch = text.match(/НАЙДЕННЫЕ ОШИБКИ:([\s\S]*?)(?=ПРЕДЛОЖЕНИЯ|ХАРАКТЕРИСТИКИ|$)/i);
  const errorsText = errorsMatch ? errorsMatch[1] : '';
  const issues = errorsText
    .split('\n')
    .filter((line) => line.trim().match(/^\d+\./))
    .map((line) => line.replace(/^\d+\.\s*/, '').trim());

  // Ищем предложения
  const suggestionsMatch = text.match(/ПРЕДЛОЖЕНИЯ ПО УЛУЧШЕНИЮ:([\s\S]*?)(?=ХАРАКТЕРИСТИКИ|$)/i);
  const suggestionsText = suggestionsMatch ? suggestionsMatch[1] : '';
  const suggestions = suggestionsText
    .split('\n')
    .filter((line) => line.trim().match(/^\d+\./))
    .map((line) => line.replace(/^\d+\.\s*/, '').trim());

  // Ищем количество слов
  const wordCountMatch = text.match(/Количество слов:\s*(\d+)/i);
  const wordCount = wordCountMatch ? parseInt(wordCountMatch[1]) : 0;

  // Ищем сложность
  const complexityMatch = text.match(/Сложность:\s*(easy|medium|hard)/i);
  const readability = (complexityMatch ? complexityMatch[1].toLowerCase() : 'medium') as
    | 'hard'
    | 'medium'
    | 'easy';

  // Ищем уровень академичности
  const academicMatch = text.match(/Уровень академичности:\s*(low|medium|high)/i);
  const academicLevel = (academicMatch ? academicMatch[1].toLowerCase() : 'medium') as
    | 'low'
    | 'medium'
    | 'high';

  return {
    score,
    issues,
    suggestions,
    wordCount,
    readability,
    academicLevel,
  };
};

/**
 * Проверяет минимальные требования работы
 */
export const validateDocumentRequirements = (
  fullText: string,
  minPages: number = 20,
  minWords: number = 5000
): {
  valid: boolean;
  wordCount: number;
  estimatedPages: number;
  issues: string[];
} => {
  const wordCount = fullText.split(/\s+/).filter((w) => w.length > 0).length;
  const estimatedPages = Math.ceil(wordCount / 250); // ~250 слов на страницу

  const issues: string[] = [];

  if (wordCount < minWords) {
    issues.push(`Текст слишком короткий: ${wordCount} слов вместо ${minWords}`);
  }

  if (estimatedPages < minPages) {
    issues.push(
      `Объём слишком мал: примерно ${estimatedPages} стр. вместо ${minPages} стр.`
    );
  }

  // Проверь наличие основных разделов
  if (!fullText.includes('[ВВЕДЕНИЕ]')) {
    issues.push('Не найдено введение');
  }

  if (!fullText.includes('ГЛАВА')) {
    issues.push('Не найдены основные главы');
  }

  if (!fullText.includes('[ЗАКЛЮЧЕНИЕ]')) {
    issues.push('Не найдено заключение');
  }

  return {
    valid: issues.length === 0,
    wordCount,
    estimatedPages,
    issues,
  };
};

/**
 * Выделяет ключевые моменты для улучшения
 */
export const identifyImprovementPriorities = (analysis: TextQualityAnalysis): string[] => {
  const priorities: string[] = [];

  if (analysis.score < 60) {
    priorities.push('⚠️ Критическое улучшение: качество текста низкое');
  } else if (analysis.score < 75) {
    priorities.push('⚠️ Требуется значительное улучшение');
  }

  if (analysis.issues.length > 5) {
    priorities.push('⚠️ Много грамматических ошибок');
  }

  if (analysis.academicLevel === 'low') {
    priorities.push('⚠️ Увеличь академичность и научность');
  }

  if (analysis.readability === 'hard') {
    priorities.push('⚠️ Упрости текст для лучшей читаемости');
  }

  if (analysis.wordCount < 1000) {
    priorities.push('⚠️ Расширь объём текста');
  }

  return priorities.length > 0
    ? priorities
    : ['✅ Текст хорошего качества, малые улучшения не требуются'];
};
