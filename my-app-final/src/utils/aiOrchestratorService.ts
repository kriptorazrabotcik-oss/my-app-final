/**
 * ИИ-Менеджер/Координатор - управляет всем процессом создания работы
 * Направляет другие ИИ, планирует запросы, контролирует качество
 */

export interface WorkPlan {
  title: string;
  totalChapters: number;
  chapters: ChapterPlan[];
  estimatedPages: number;
  keyPoints: string[];
  researchTasks: string[];
  formatRequirements: string[];
  qualityChecks: string[];
}

export interface ChapterPlan {
  number: number;
  title: string;
  keyQuestions: string[];
  requiredElements: string[];
  pages: number;
  researchSources: string[];
}

export interface OrchestrationTask {
  type: 'research' | 'write' | 'check' | 'improve' | 'solve-task' | 'format';
  priority: 'high' | 'medium' | 'low';
  description: string;
  requiredInput: string;
  expectedOutput: string;
  attempts: number;
}

export interface DocumentQualityMetrics {
  completeness: number; // 0-100
  plagiarity: number; // 0-100 (0 = no plagiarism)
  formatting: number; // 0-100
  academicLevel: number; // 0-100
  overallScore: number; // 0-100
  issues: string[];
  recommendations: string[];
}

/**
 * Генерирует детальный план работы
 */
export const generateWorkPlan = (options: {
  topic: string;
  discipline: string;
  pages: number;
  chapters: number;
  workType: 'coursework' | 'practical-report' | 'essay' | 'research';
}): WorkPlan => {
  const chapterPages = Math.floor(options.pages / options.chapters);

  return {
    title: options.topic,
    totalChapters: options.chapters,
    chapters: Array.from({ length: options.chapters }, (_, i) => ({
      number: i + 1,
      title: `Глава ${i + 1}: ${getChapterTitle(options.discipline, i)}`,
      keyQuestions: generateKeyQuestions(options.discipline, i),
      requiredElements: [
        'Введение раздела',
        'Минимум 3 подраздела',
        'Примеры и иллюстрации',
        'Выводы по главе',
      ],
      pages: chapterPages,
      researchSources: generateResearchSources(options.discipline, i),
    })),
    estimatedPages: options.pages,
    keyPoints: generateKeyPoints(options.topic, options.discipline),
    researchTasks: generateResearchTasks(options.discipline),
    formatRequirements: [
      'Красная строка для каждого абзаца (1.25см)',
      'Межстрочный интервал 1.5',
      'Шрифт Times New Roman 12pt',
      'Поля: 2см слева, 1.5см справа, 2см сверху/снизу',
      'Выравнивание по ширине',
      'Нумерация страниц снизу по центру',
    ],
    qualityChecks: [
      'Проверка на антиплагиат (минимум 80% оригинальности)',
      'Проверка грамматики и пунктуации',
      'Проверка логики изложения',
      'Проверка соответствия ГОСТ',
      'Проверка наличия всех необходимых элементов',
      'Проверка корректности цитирования',
    ],
  };
};

const getChapterTitle = (discipline: string, chapterIndex: number): string => {
  const titles: Record<string, string[]> = {
    Экономика: [
      'Теоретические основы и концепции',
      'Применение в современной экономике',
      'Анализ тенденций и перспектив',
    ],
    Право: [
      'Правовые основы и понятия',
      'Судебная практика и прецеденты',
      'Критический анализ и предложения',
    ],
    История: [
      'Историческое развитие темы',
      'Ключевые события и персоналии',
      'Влияние на современность',
    ],
    Философия: [
      'Философские концепции и теории',
      'Критический анализ подходов',
      'Современное значение и приложения',
    ],
    Психология: [
      'Теоретические основы в психологии',
      'Эмпирические исследования',
      'Практическое применение в жизни',
    ],
    Математика: [
      'Базовые понятия и определения',
      'Теоремы и доказательства',
      'Практическое применение и задачи',
    ],
  };

  const disciplineTitles = titles[discipline] || titles['Экономика'];
  return disciplineTitles[chapterIndex] || `Раздел ${chapterIndex + 1}`;
};

const generateKeyQuestions = (discipline: string, chapterIndex: number): string[] => {
  const questions: Record<string, string[][]> = {
    Экономика: [
      [
        'Что такое...?',
        'Какова история развития...?',
        'Какие основные теории объясняют...?',
      ],
      [
        'Как применяется... в практике?',
        'Какие факторы влияют на...?',
        'Какие примеры из истории...?',
      ],
      [
        'Какие тенденции наблюдаются...?',
        'Какие проблемы существуют...?',
        'Каковы перспективы...?',
      ],
    ],
    Право: [
      [
        'Какие правовые нормы регулируют...?',
        'Какова история развития законодательства...?',
        'Какие основные принципы...?',
      ],
      [
        'Какова судебная практика...?',
        'Какие прецеденты существуют...?',
        'Как судят в разных странах...?',
      ],
      [
        'Какие проблемы в законодательстве...?',
        'Какие предложения по улучшению...?',
        'Как развивается право...?',
      ],
    ],
  };

  const disciplineQuestions = questions[discipline];
  if (!disciplineQuestions) {
    return [
      'Что такое основные концепции этой темы?',
      'Как это проявляется в практике?',
      'Какие существуют подходы?',
    ];
  }

  return disciplineQuestions[Math.min(chapterIndex, disciplineQuestions.length - 1)];
};

const generateResearchSources = (discipline: string, chapterIndex: number): string[] => [
  `Научные статьи по ${discipline}`,
  'Монографии авторитетных авторов',
  'Примеры из реальной практики',
  'Статистические данные',
  'Случаи из судебной практики',
  'Интервью с экспертами',
];

const generateKeyPoints = (topic: string, discipline: string): string[] => [
  `Полное раскрытие темы "${topic}"`,
  'Оригинальность изложения (минимум 80%)',
  'Научность текста и использование терминологии',
  'Логичность и структурированность',
  'Наличие примеров и доказательств',
  'Соответствие всем требованиям ГОСТ',
  'Профессиональное оформление',
];

const generateResearchTasks = (discipline: string): string[] => [
  'Изучить основные источники по теме',
  'Собрать не менее 10 источников',
  'Выделить ключевые идеи',
  'Подготовить примеры и цитаты',
  'Сформировать собственную позицию',
  'Подготовить возможные контраргументы',
];

/**
 * Строит промпт для ИИ-менеджера
 */
export const buildOrchestrationPrompt = (plan: WorkPlan): string => {
  return `ТЫ - ГЛАВНЫЙ ИИ-МЕНЕДЖЕР СОЗДАНИЯ АКАДЕМИЧЕСКОЙ РАБОТЫ.

ТВОЯ ЗАДАЧА: Руководить ПОЛНЫМ процессом создания идеальной курсовой работы.

📋 ПЛАН РАБОТЫ:
Тема: ${plan.title}
Всего глав: ${plan.totalChapters}
Объём: ${plan.estimatedPages} страниц (по ГОСТ Р 7.0.97-2016)

🎯 ТРЕБОВАНИЯ К КАЧЕСТВУ:
${plan.qualityChecks.map((q) => `• ${q}`).join('\n')}

📝 ТРЕБОВАНИЯ К ОФОРМЛЕНИЮ:
${plan.formatRequirements.map((f) => `• ${f}`).join('\n')}

⚡ ТВИ ОБЯЗАННОСТИ:
1. Направлять других ИИ для создания контента
2. Контролировать качество каждого раздела
3. Проверять на антиплагиат
4. Улучшать текст систематически
5. Обеспечивать соответствие всем требованиям
6. Делать множество запросов до достижения идеального результата
7. Отслеживать прогресс и корректировать план при необходимости

✅ КРИТЕРИИ ИДЕАЛЬНОГО РЕЗУЛЬТАТА:
• Оригинальность: 85%+
• Грамматика: идеальная
• Логика: безупречная
• Оформление: 100% по ГОСТ
• Полнота: все элементы на месте
• Академичность: максимальная для уровня
• Нет плагиата: абсолютно

НАЧНИ СЕЙЧАС: Раскрой план в деталях и опиши, как ты будешь контролировать качество.`;
};

/**
 * Строит промпт для начисления метрик качества
 */
export const buildQualityMetricsPrompt = (documentText: string): string => {
  return `ПРОАНАЛИЗИРУЙ КАЧЕСТВО ЭТОЙ РАБОТЫ ПО ВСЕМ ПАРАМЕТРАМ:

ДОКУМЕНТ:
"""
${documentText.substring(0, 3000)}
"""

ОЦЕНИ И ВЕРНИ РЕЗУЛЬТАТ В ФОРМАТЕ JSON:
{
  "completeness": число от 0 до 100,
  "plagiarity": число от 0 до 100 (0 = оригинально, 100 = скопировано),
  "formatting": число от 0 до 100,
  "academicLevel": число от 0 до 100,
  "overallScore": число от 0 до 100,
  "issues": [список проблем],
  "recommendations": [список рекомендаций по улучшению]
}

КРИТЕРИИ:
- Completeness: насколько полно раскрыта тема (0-100)
- Plagiarity: оригинальность текста (0=плагиат, 100=полностью оригинально)
- Formatting: оформление по ГОСТ (красная строка, интервалы, шрифты, поля)
- AcademicLevel: уровень научности (использование терминологии, структура, логика)
- OverallScore: средняя оценка всех параметров

ВЕРНИ ТОЛЬКО JSON БЕЗ ПОЯСНЕНИЙ!`;
};

/**
 * Создаёт стратегию улучшения документа
 */
export const createImprovementStrategy = (metrics: DocumentQualityMetrics): OrchestrationTask[] => {
  const tasks: OrchestrationTask[] = [];

  if (metrics.plagiarity > 20) {
    tasks.push({
      type: 'improve',
      priority: 'high',
      description: 'Переписать текст для повышения оригинальности',
      requiredInput: 'Средний текст с низкой оригинальностью',
      expectedOutput: 'Полностью переработанный текст (85%+ оригинальности)',
      attempts: 3,
    });
  }

  if (metrics.formatting < 80) {
    tasks.push({
      type: 'format',
      priority: 'high',
      description: 'Привести оформление в соответствие с ГОСТ',
      requiredInput: 'Текст с ошибками форматирования',
      expectedOutput: 'Идеально отформатированный текст',
      attempts: 2,
    });
  }

  if (metrics.completeness < 85) {
    tasks.push({
      type: 'write',
      priority: 'high',
      description: 'Дополнить недостающие элементы',
      requiredInput: 'План какие элементы добавить',
      expectedOutput: 'Полный текст со всеми необходимыми элементами',
      attempts: 2,
    });
  }

  if (metrics.academicLevel < 75) {
    tasks.push({
      type: 'improve',
      priority: 'medium',
      description: 'Повысить научность текста',
      requiredInput: 'Текст низкого научного уровня',
      expectedOutput: 'Текст с максимальной научностью',
      attempts: 2,
    });
  }

  tasks.push({
    type: 'check',
    priority: 'high',
    description: 'Финальная проверка всех параметров',
    requiredInput: 'Полный готовый документ',
    expectedOutput: 'Отчёт о согласовании всех требований',
    attempts: 1,
  });

  return tasks;
};

/**
 * Генерирует отчёт менеджера о состоянии работы
 */
export const generateOrchestratorReport = (
  plan: WorkPlan,
  metrics: DocumentQualityMetrics,
  progress: number
): string => {
  return `
╔════════════════════════════════════════════════════════════════╗
║        ОТЧЁТ ИИ-МЕНЕДЖЕРА О СОСТОЯНИИ РАБОТЫ                 ║
╚════════════════════════════════════════════════════════════════╝

📋 РАБОТА: ${plan.title}
📊 ПРОГРЕСС: ${progress}%
⏱️  ВРЕМЯ: ${new Date().toLocaleString('ru-RU')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📈 МЕТРИКИ КАЧЕСТВА:

✓ Полнота контента: ${metrics.completeness}%
✓ Оригинальность: ${100 - metrics.plagiarity}%
✓ Оформление: ${metrics.formatting}%
✓ Научность: ${metrics.academicLevel}%
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 ОБЩАЯ ОЦЕНКА: ${metrics.overallScore}/100

${
  metrics.overallScore >= 90
    ? '✅ РАБОТА ГОТОВА К СДАЧЕ - все требования соблюдены!'
    : metrics.overallScore >= 75
      ? '⚠️  ТРЕБУЕТСЯ ДОРАБОТКА - нужно исправить некоторые элементы'
      : '❌ КРИТИЧЕСКОЕ СОСТОЯНИЕ - требуется полная переработка'
}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 НАЙДЕННЫЕ ПРОБЛЕМЫ:
${metrics.issues.map((issue, i) => `${i + 1}. ${issue}`).join('\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💡 РЕКОМЕНДАЦИИ:
${metrics.recommendations.map((rec, i) => `${i + 1}. ${rec}`).join('\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 ПЛАН ДЕЙСТВИЙ:
Я буду контролировать каждый аспект вашей работы и обеспечу её
идеальное качество перед сдачей. На каждого критерия будет несколько
попыток улучшения до достижения 90%+ оценки.

Всё работает по плану! 🚀
`;
};
