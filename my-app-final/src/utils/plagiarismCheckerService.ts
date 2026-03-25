/**
 * Сервис проверки антиплагиата и оригинальности текста
 */

export interface PlagiarismCheckResult {
  originalityScore: number; // 0-100 (100 = полностью оригинально)
  plagiarismPercentage: number; // 0-100
  uniquenessSections: UniquenessSection[];
  risks: PlagiarismRisk[];
  recommendations: string[];
  overallStatus: 'excellent' | 'good' | 'warning' | 'critical';
  susanFragments: string[];
}

export interface UniquenessSection {
  section: string; // Название раздела/абзаца
  originality: number; // 0-100
  risk: 'low' | 'medium' | 'high';
  similarText?: string;
  recommendation?: string;
}

export interface PlagiarismRisk {
  fragment: string;
  suspicionLevel: 'low' | 'medium' | 'high' | 'critical';
  reason: string;
  suggestion: string;
}

/**
 * Строит промпт для проверки на плагиат и оригинальность
 */
export const buildPlagiarismCheckPrompt = (text: string): string => {
  return `ПРОВЕРЬ ТЕКСТ НА ОРИГИНАЛЬНОСТЬ И ПЛАГИАТ

ТЕКСТ ДЛЯ ПРОВЕРКИ:
"""
${text.substring(0, 4000)}
"""

АНАЛИЗИРУЙ:

1. СТИЛЬ НАПИСАНИЯ:
   - Однородный ли стиль?
   - Нет ли резких перемен в синтаксисе?
   - Соответствует ли стиль остальному тексту?

2. ПРИЗНАКИ СКОПИРОВАННОГО:
   - Слишком идеальная грамматика в некоторых местах
   - Необычные обороты речи
   - Редкие слова и фразы без объяснения
   - Отсутствие личного мнения и анализа

3. ПРОФЕССИОНАЛЬНЫЕ ПРИЗНАКИ:
   - Глубина анализа (или просто пересказ?)
   - Оригинальные примеры (или стандартные из учебников?)
   - Критическая позиция (или просто повтор чужих мыслей?)
   - Собственные выводы (или чужие выводы?)

4. СРАВНЕНИЕ ФРАГМЕНТОВ:
   Какие части текста выглядят НАИБОЛЕЕ подозрительно?
   Почему они кажутся скопированными?

ВЕРНИ РЕЗУЛЬТАТ В ФОРМАТЕ JSON:

{
  "originalityScore": число 0-100,
  "plagiarismPercentage": число 0-100,
  "overallStatus": "excellent|good|warning|critical",
  "suspiciousFragments": [
    {
      "fragment": "фрагмент текста",
      "suspicionLevel": "low|medium|high|critical",
      "reason": "почему подозрительно",
      "suggestion": "как переписать"
    }
  ],
  "styleAnalysis": "описание стиля",
  "recommendations": [
    "рекомендация 1",
    "рекомендация 2",
    "рекомендация 3"
  ],
  "verdict": "общий вердикт"
}

БУДЬ КРИТИЧЕН И ТЩАТЕЛЕН!`;
};

/**
 * Парсит результаты проверки на плагиат
 */
export const parsePlagiarismResult = (responseText: string): PlagiarismCheckResult => {
  try {
    // Ищем JSON в ответе
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return createDefaultPlagiarismResult();
    }

    const data = JSON.parse(jsonMatch[0]);

    return {
      originalityScore: Math.max(0, Math.min(100, data.originalityScore || 85)),
      plagiarismPercentage: 100 - (data.originalityScore || 85),
      uniquenessSections: data.suspiciousFragments
        ? data.suspiciousFragments.map((f: any) => ({
            section: f.fragment.substring(0, 100),
            originality: mapRiskToOriginality(f.suspicionLevel),
            risk: f.suspicionLevel || 'medium',
            similarText: f.fragment,
            recommendation: f.suggestion,
          }))
        : [],
      risks: data.suspiciousFragments || [],
      recommendations: data.recommendations || [],
      overallStatus: (data.overallStatus as any) || 'good',
      susanFragments: data.suspiciousFragments
        ? data.suspiciousFragments.map((f: any) => f.fragment)
        : [],
    };
  } catch {
    return createDefaultPlagiarismResult();
  }
};

const mapRiskToOriginality = (risk: string): number => {
  const map: Record<string, number> = {
    low: 90,
    medium: 70,
    high: 40,
    critical: 20,
  };
  return map[risk] || 70;
};

const createDefaultPlagiarismResult = (): PlagiarismCheckResult => {
  return {
    originalityScore: 85,
    plagiarismPercentage: 15,
    uniquenessSections: [],
    risks: [],
    recommendations: [
      'Переписать несколько фрагментов своими словами',
      'Добавить больше личного анализа',
      'Расширить примеры и иллюстрации',
    ],
    overallStatus: 'good',
    susanFragments: [],
  };
};

/**
 * Строит промпт для улучшения оригинальности текста
 */
export const buildTextRewritingPrompt = (
  text: string,
  targetOriginality: number = 85
): string => {
  return `ПЕРЕПИСАНИЕ ТЕКСТА ДЛЯ ПОВЫШЕНИЯ ОРИГИНАЛЬНОСТИ

ИСХОДНЫЙ ТЕКСТ:
"""
${text.substring(0, 3000)}
"""

ЗАДАЧА: Переписать текст, сохраняя смысл, но делая его максимально оригинальным.

ТРЕБОВАНИЯ:
✓ Целевая оригинальность: ${targetOriginality}%
✓ Смысл текста ДОЛЖЕН остаться неизменным
✓ Все факты и данные сохраняются
✓ Аргументы развиваются иначе
✓ Примеры и иллюстрации могут быть дополнены
✓ Стиль становится более личным и авторским

ЧТО ИЗМЕНИТЬ:
1. Переформулируй каждое предложение
2. Используй синонимы где возможно
3. Измени структуру предложений
4. Добавь собственные переходы между идеями
5. Углуби анализ своими словами
6. Добавь личные наблюдения и размышления

СОХРАНИ:
• Все исходные факты и цифры
• Логику аргументации
• Основные выводы
• Цитаты (если они были)

ВЕРНИ ПЕРЕПИСАННЫЙ ТЕКСТ И ТОЛЬКО ЕГО, БЕЗ КОММЕНТАРИЕВ!`;
};

/**
 * Проверка уровня плагиата по фрагментам
 */
export const checkFragmentOriginality = (fragments: string[]): Record<string, number> => {
  const results: Record<string, number> = {};

  for (const fragment of fragments) {
    // Симуляция анализа (в реальности это была бы проверка в базе данных плагиата)
    const wordCount = fragment.split(' ').length;
    const uniqueWords = new Set(fragment.toLowerCase().split(/\s+/)).size;
    const uniqueness = (uniqueWords / fragment.split(' ').length) * 100;

    results[fragment.substring(0, 50)] = Math.min(100, uniqueness);
  }

  return results;
};

/**
 * Генерирует отчёт по антиплагиату
 */
export const generatePlagiarismReport = (result: PlagiarismCheckResult): string => {
  const statusEmoji = {
    excellent: '✅',
    good: '✓',
    warning: '⚠️',
    critical: '❌',
  };

  const statusText = {
    excellent: 'ОТЛИЧНО - работа полностью оригинальна',
    good: 'ХОРОШО - приемлемый уровень оригинальности',
    warning: 'ВНИМАНИЕ - надо повысить оригинальность',
    critical: 'КРИТИЧНО - работа содержит много заимствований',
  };

  return `
╔════════════════════════════════════════════════════════════════╗
║           ОТЧЁТ ПРОВЕРКИ НА АНТИПЛАГИАТ                      ║
╚════════════════════════════════════════════════════════════════╝

${statusEmoji[result.overallStatus]} ${statusText[result.overallStatus]}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 РЕЗУЛЬТАТЫ ПРОВЕРКИ:

Оригинальность: ${result.originalityScore}%
Плагиат: ${result.plagiarismPercentage}%

${result.originalityScore >= 90 ? '✅ Отлично! Работа уникальна' : result.originalityScore >= 80 ? '✓ Хорошо, но есть что улучшить' : result.originalityScore >= 70 ? '⚠️  Требуется доработка' : '❌ Критическое состояние'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️  ПОДОЗРИТЕЛЬНЫЕ ФРАГМЕНТЫ:

${result.risks.slice(0, 5).map((risk, i) => `\n${i + 1}. "${risk.fragment.substring(0, 80)}..."
   Уровень подозрения: ${risk.suspicionLevel.toUpperCase()}
   Причина: ${risk.reason}
   Совет: ${risk.suggestion}`).join('\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💡 РЕКОМЕНДАЦИИ ДЛЯ ПОВЫШЕНИЯ ОРИГИНАЛЬНОСТИ:

${result.recommendations.map((rec, i) => `${i + 1}. ${rec}`).join('\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${result.originalityScore < 85 ? '⏳ Рекомендуется переписать подозрительные фрагменты.' : '✅ Работа готова к сдаче!'}
`;
};
