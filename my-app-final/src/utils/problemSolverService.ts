/**
 * Сервис решения задач на все предметы
 * ИИ решает задачи и объясняет решение
 */

export interface ProblemSolvingRequest {
  discipline: string; // Предмет (Математика, Физика, Химия и т.д.)
  problem: string; // Описание задачи
  problemType: 'calculation' | 'proof' | 'essay-question' | 'analyze' | 'code';
  difficulty: 'easy' | 'medium' | 'hard';
  includeExplanation: boolean;
  includeSteps: boolean;
}

export interface ProblemSolution {
  problem: string;
  answer: string;
  explanation: string;
  steps: string[];
  formula?: string;
  keyPoints: string[];
  sourceReferences?: string[];
  difficulty: string;
  estimatedTime?: string;
}

export interface TaskBank {
  discipline: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  categories: string[];
  estimatedCount: number;
  examples: string[];
}

/**
 * Строит промпт для решения задачи
 */
export const buildProblemSolvingPrompt = (request: ProblemSolvingRequest): string => {
  const difficultyMap = {
    easy: 'простая (базовый уровень)',
    medium: 'средняя (школьный уровень)',
    hard: 'сложная (олимпиадный уровень)',
  };

  return `РЕШИ ЗАДАЧУ МАКСИМАЛЬНО ПОДРОБНО И ПЕДАГОГИЧНО!

📚 ПРЕДМЕТ: ${request.discipline}
📊 СЛОЖНОСТЬ: ${difficultyMap[request.difficulty]}
📋 ТИП ЗАДАЧИ: ${request.problemType === 'calculation' ? 'Вычисления' : request.problemType === 'proof' ? 'Доказательство' : request.problemType === 'essay-question' ? 'Вопрос с развёрнутым ответом' : request.problemType === 'analyze' ? 'Анализ' : 'Код'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ЗАДАЧА:
"""
${request.problem}
"""

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ТРЕБОВАНИЯ К РЕШЕНИЮ:

${
  request.includeSteps
    ? `✓ ПОШАГОВОЕ РЕШЕНИЕ:
   1. Начни с анализа условия
   2. Раскрой все этапы решения
   3. Покажи все промежуточные вычисления
   4. Объясни каждый шаг`
    : ''
}

${
  request.includeExplanation
    ? `✓ ПОДРОБНОЕ ОБЪЯСНЕНИЕ:
   • Почему используется именно этот метод?
   • Какие знания и формулы применяются?
   • Как это связано с другими темами?
   • Частые ошибки при решении`
    : ''
}

✓ ЯСНОСТЬ:
   • Используй понятный язык
   • Объясняй все терминология
   • Давай аналогии если нужно
   • Структурируй ответ логично

✓ ПРАВИЛЬНОСТЬ:
   • Проверь решение дважды
   • Убедись в правильности ответа
   • Укажи единицы измерения
   • Проверь логику рассуждений

${request.problemType === 'calculation' ? `✓ ВЫЧИСЛЕНИЯ:
   • Покажи все формулы в начале
   • Подставь числовые значения
   • Покажи промежуточные результаты
   • Дай окончательный ответ` : ''}

${request.problemType === 'proof' ? `✓ ДОКАЗАТЕЛЬСТВО:
   • Начни с исходных условий
   • Применяй логические правила
   • Каждый шаг должен следовать из предыдущего
   • Заканчивай тем, что нужно доказать (Q.E.D.)` : ''}

${request.problemType === 'essay-question' ? `✓ РАЗВЁРНУТЫЙ ОТВЕТ:
   • Дай полный и глубокий ответ
   • Приведи примеры и иллюстрации
   • Раскрой различные аспекты вопроса
   • Дай выводы` : ''}

ФОРМАТ ОТВЕТА:

🎯 ОТВЕТ: [основной результат/ответ]

📝 РЕШЕНИЕ:
[пошаговое решение]

💡 ОБЪЯСНЕНИЕ:
[подробное объяснение]

🔑 КЛЮЧЕВЫЕ МОМЕНТЫ:
• [главная идея 1]
• [главная идея 2]  
• [главная идея 3]

⚠️ ЧАСТЫЕ ОШИБКИ:
• [ошибка 1]
• [ошибка 2]

📚 СВЯЗЬ С ТЕОРИЕЙ:
[как это связано с основными понятиями предмета]

РЕШАЙ ПРЯМО СЕЙЧАС И БУДЬ МАКСИМАЛЬНО СИСТЕМАТИЧЕН!`;
};

/**
 * Парсит решение задачи
 */
export const parseProblemSolution = (
  problem: string,
  responseText: string,
  discipline: string
): ProblemSolution => {
  // Ищем ответ
  const answerMatch = responseText.match(/🎯 ОТВЕТ:\s*([\s\S]*?)(?=📝|💡|$)/i);
  const answer = answerMatch ? answerMatch[1].trim() : '';

  // Ищем решение
  const solutionMatch = responseText.match(/📝 РЕШЕНИЕ:\s*([\s\S]*?)(?=💡|🔑|$)/i);
  const solution = solutionMatch ? solutionMatch[1].trim() : '';

  // Ищем объяснение
  const explanationMatch = responseText.match(/💡 ОБЪЯСНЕНИЕ:\s*([\s\S]*?)(?=🔑|⚠️|$)/i);
  const explanation = explanationMatch ? explanationMatch[1].trim() : '';

  // Ищем ключевые моменты
  const keyPointsMatch = responseText.match(/🔑 КЛЮЧЕВЫЕ МОМЕНТЫ:\s*([\s\S]*?)(?=⚠️|📚|$)/i);
  const keyPointsText = keyPointsMatch ? keyPointsMatch[1] : '';
  const keyPoints = keyPointsText
    .split('\n')
    .filter((l) => l.trim().match(/^•|^-|^\d+\./))
    .map((l) => l.replace(/^•|^-|^\d+\.\s*/, '').trim());

  // Ищем шаги
  const steps = solution
    .split('\n')
    .filter((l) => l.trim().match(/^\d+\.|^шаг|^step/i))
    .map((l) => l.replace(/^\d+\.|^шаг|^step/i, '').trim());

  return {
    problem,
    answer: answer || responseText.substring(0, 200),
    explanation: explanation || 'Смотри в полном решении выше',
    steps: steps.length > 0 ? steps : [solution],
    keyPoints: keyPoints.length > 0 ? keyPoints : ['Решение получено'],
    difficulty: 'medium',
    estimatedTime: '5-15 минут',
  };
};

/**
 * Генерирует наборы задач для практики
 */
export const generateTaskBankPrompt = (discipline: string, topic: string): string => {
  return `СОЗДАЙ НАБОР ТИПИЧНЫХ ЗАДАЧ ДЛЯ ПРАКТИКИ

📚 ПРЕДМЕТ: ${discipline}
📖 ТЕМА: ${topic}

ТРЕБОВАНИЯ:
✓ Создай 15-20 задач разной сложности
✓ Каждая задача должна быть реалистичной
✓ Задачи должны покрывать разные аспекты темы
✓ Включи решение для каждой

ФОРМАТ:

СЛОЖНОСТЬ: ПРОСТАЯ (школьный уровень)
---
Задача 1: [описание]
Решение: [ответ]

Задача 2: [описание]
Решение: [ответ]

СЛОЖНОСТЬ: СРЕДНЯЯ
---
Задача 3: [описание]  
Решение: [ответ]

СЛОЖНОСТЬ: СЛОЖНАЯ (олимпиадный уровень)
---
Задача 10: [описание]
Решение: [ответ]

Создавай много разных вариаций!`;
};

/**
 * Ускоренное решение нескольких задач
 */
export const buildBatchProblemSolvingPrompt = (
  discipline: string,
  problems: string[],
  includeExplanation: boolean = true
): string => {
  return `РЕШИ ВСЕ ЭТИ ЗАДАЧИ БЫСТРО И ПРАВИЛЬНО

📚 ПРЕДМЕТ: ${discipline}
📊 КОЛИЧЕСТВО ЗАДАЧ: ${problems.length}

${problems.map((p, i) => `\n▼ ЗАДАЧА ${i + 1}:\n${p}`).join('\n')}

ФОРМАТ ОТВЕТОВ (для каждой задачи):

【Задача X】
✓ ОТВЕТ: [основной результат]
${includeExplanation ? '✓ ОБЪЯСНЕНИЕ: [короткое объяснение]' : ''}

РЕШАЙ БЫСТРО! Это срочно!`;
};

/**
 * Интеграция решённых задач в работу
 */
export const integrateProblemsIntoWork = (
  documentText: string,
  solvedProblems: ProblemSolution[],
  sectionTitle: string = 'Практические задачи'
): string => {
  const problemsSection = `

## ${sectionTitle}

${solvedProblems
  .map(
    (solution, i) => `

### Задача ${i + 1}

**Условие:** ${solution.problem.substring(0, 200)}...

**Решение:**
${solution.steps.map((step, idx) => `${idx + 1}. ${step}`).join('\n')}

**Ответ:** ${solution.answer}

**Объяснение:** ${solution.explanation}

**Ключевые моменты:**
${solution.keyPoints.map((kp) => `• ${kp}`).join('\n')}
`
  )
  .join('\n')}
`;

  return documentText + problemsSection;
};

/**
 * Валидация решения задачи
 */
export const validateProblemSolution = (solution: ProblemSolution): { valid: boolean; issues: string[] } => {
  const issues: string[] = [];

  if (!solution.answer || solution.answer.length < 5) {
    issues.push('Ответ слишком короткий или отсутствует');
  }

  if (!solution.explanation || solution.explanation.length < 50) {
    issues.push('Объяснение недостаточное');
  }

  if (solution.steps.length === 0) {
    issues.push('Нет пошагового решения');
  }

  if (solution.keyPoints.length === 0) {
    issues.push('Нет ключевых моментов');
  }

  return {
    valid: issues.length === 0,
    issues,
  };
};
