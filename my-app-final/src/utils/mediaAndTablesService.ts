/**
 * Сервис поиска и вставки изображений в работу
 */

export interface ImageData {
  id: string;
  url: string;
  title: string;
  author: string;
  source: 'unsplash' | 'pixabay' | 'uploaded';
  caption?: string;
}

export interface TableData {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
  caption?: string;
}

export interface Chart {
  id: string;
  type: 'bar' | 'pie' | 'line' | 'area';
  title: string;
  data: Array<{ label: string; value: number }>;
  caption?: string;
}

/**
 * Ищет изображения по ключевому слову на Unsplash
 */
export const searchUnsplashImages = async (
  query: string,
  count: number = 3,
  apiKey?: string
): Promise<ImageData[]> => {
  try {
    // Если нет API ключа, используем публичный поиск через backend
    const endpoint = apiKey ? '/api/search-images' : '/api/search-images-public';

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        count,
        apiKey,
        source: 'unsplash',
      }),
    });

    if (!response.ok) {
      throw new Error(`Image search failed: ${response.status}`);
    }

    const data = await response.json();
    return data.images || [];
  } catch (err) {
    console.error('Error searching images:', err);
    return [];
  }
};

/**
 * Генерирует промпт для создания таблицы
 */
export const buildTableGenerationPrompt = (options: {
  topic: string;
  tableDescription: string;
  discipline: string;
  rowCount: number;
}): string => {
  return `ЗАДАЧА: Создай РЕАЛИСТИЧНУЮ ТАБЛИЦУ по следующим параметрам.

ТАБЛИЦА ДЛЯ: ${options.topic}
ОПИСАНИЕ: ${options.tableDescription}
ДИСЦИПЛИНА: ${options.discipline}
КОЛИЧЕСТВО СТРОК: ${options.rowCount}

ТРЕБОВАНИЯ:
✓ Таблица должна быть информативной и реалистичной
✓ Используй правдивые, логичные данные
✓ Заголовки столбцов должны быть ясными
✓ Значения должны быть вероятностными и взаимосвязанными
✓ Включи единицы измерения где нужно

ФОРМАТ ОТВЕТА (СТРОГО):

ЗАГОЛОВКИ СТОЛБЦОВ: Столбец1 | Столбец2 | Столбец3 | Столбец4

СТРОКИ ДАННЫХ:
1. Значение1 | Значение2 | Значение3 | Значение4
2. Значение1 | Значение2 | Значение3 | Значение4
3. Значение1 | Значение2 | Значение3 | Значение4
...

ПРИМЕР ТАБЛИЦЫ ДЛЯ ЭКОНОМИКИ:

ЗАГОЛОВКИ СТОЛБЦОВ: Показатель | 2022 | 2023 | 2024

СТРОКИ ДАННЫХ:
1. Объём продаж (млн ₽) | 1500 | 1850 | 2100
2. Прибыль (млн ₽) | 250 | 320 | 420
3. Рентабельность (%) | 16.7 | 17.3 | 20.0
4. Количество сотрудников | 450 | 520 | 580
5. Прямые затраты (млн ₽) | 1250 | 1530 | 1680

СОЗДАЙ ТАКИХ ТАБЛИЦ ПРЯМО СЕЙЧАС!`;
};

/**
 * Парсит таблицу из ответа AI
 */
export const parseTableResponse = (text: string): TableData => {
  // Ищем заголовки
  const headerMatch = text.match(/ЗАГОЛОВКИ СТОЛБЦОВ:\s*(.+)/);
  const headers = headerMatch
    ? headerMatch[1].split('|').map((h) => h.trim())
    : ['Столбец 1', 'Столбец 2'];

  // Ищем строки данных
  const rowsMatch = text.match(/СТРОКИ ДАННЫХ:([\s\S]*?)(?=ПРИМЕР|$)/);
  const rowsText = rowsMatch ? rowsMatch[1] : '';

  const rows = rowsText
    .split('\n')
    .filter((line) => line.trim().match(/^\d+\./))
    .map((line) => {
      const cleanLine = line.replace(/^\d+\.\s*/, '');
      return cleanLine.split('|').map((cell) => cell.trim());
    });

  return {
    id: `table_${Date.now()}`,
    title: 'Таблица',
    headers,
    rows: rows.length > 0 ? rows : [['Данные', 'не найдены']],
    caption: 'Таблица данных',
  };
};

/**
 * Генерирует промпт для создания диаграммы
 */
export const buildChartGenerationPrompt = (options: {
  topic: string;
  chartType: 'bar' | 'pie' | 'line';
  description: string;
  discipline: string;
}): string => {
  return `ЗАДАЧА: Создай ДАННЫЕ ДЛЯ ДИАГРАММЫ .

ДЛЯ ТЕМЫ: ${options.topic}
ТИП ДИАГРАММЫ: ${options.chartType === 'bar' ? 'Столбчатая' : options.chartType === 'pie' ? 'Круговая' : 'Линейная'}
ОПИСАНИЕ: ${options.description}

ТРЕБОВАНИЯ:
✓ Реалистичные и логичные значения
✓ 5-8 категорий
✓ Значения должны быть пропорциональны

ФОРМАТ ОТВЕТА:

КАТЕГОРИЯ 1: 25
КАТЕГОРИЯ 2: 18
КАТЕГОРИЯ 3: 32
КАТЕГОРИЯ 4: 15
КАТЕГОРИЯ 5: 10

Создай такие данные сейчас!`;
};

/**
 * Парсит данные диаграммы из ответа AI
 */
export const parseChartResponse = (text: string, type: 'bar' | 'pie' | 'line'): Chart => {
  const lines = text.split('\n').filter((line) => line.includes(':'));

  const data = lines
    .map((line) => {
      const [label, value] = line.split(':').map((s) => s.trim());
      return {
        label: label.replace(/^\d+\.\s*/, ''),
        value: parseInt(value) || 0,
      };
    })
    .filter((item) => !isNaN(item.value));

  return {
    id: `chart_${Date.now()}`,
    type,
    title: 'Диаграмма',
    data: data.length > 0 ? data : [{ label: 'Данные', value: 100 }],
    caption: 'Диаграмма данных',
  };
};

/**
 * Вставляет таблицу в текст работы
 */
export const insertTableIntoText = (text: string, table: TableData, position: string): string => {
  const tableMarkdown = `\n\nТабл. Таблица: ${table.title}\n| ${table.headers.join(' | ')} |\n| ${table.headers.map(() => '---').join(' | ')} |\n${table.rows.map((row) => `| ${row.join(' | ')} |`).join('\n')}\n\n`;

  if (position === 'next') {
    return text + tableMarkdown;
  }

  return tableMarkdown + text;
};

/**
 * Структурирует работу с таблицами и изображениями
 */
export const enrichDocumentWithMediaElements = (
  mainText: string,
  tables: TableData[],
  images: ImageData[],
  charts: Chart[]
): string => {
  let enrichedText = mainText;

  // Добавь таблицы
  if (tables.length > 0) {
    enrichedText += '\n\n=== ТАБЛИЦЫ ===\n\n';
    tables.forEach((table, idx) => {
      enrichedText += `Таблица ${idx + 1}: ${table.title}\n`;
      enrichedText += `| ${table.headers.join(' | ')} |\n`;
      enrichedText += `| ${table.headers.map(() => '---').join(' | ')} |\n`;
      table.rows.forEach((row) => {
        enrichedText += `| ${row.join(' | ')} |\n`;
      });
      enrichedText += '\n';
    });
  }

  // Добавь диаграммы
  if (charts.length > 0) {
    enrichedText += '\n\n=== ДИАГРАММЫ ===\n\n';
    charts.forEach((chart, idx) => {
      enrichedText += `Диаграмма ${idx + 1} (${chart.type}): ${chart.title}\n`;
      chart.data.forEach((item) => {
        enrichedText += `  • ${item.label}: ${item.value}\n`;
      });
      enrichedText += '\n';
    });
  }

  // Добавь ссылки на изображения
  if (images.length > 0) {
    enrichedText += '\n\n=== ИЗОБРАЖЕНИЯ И ИСТОЧНИКИ ===\n\n';
    images.forEach((img, idx) => {
      enrichedText += `Рис. ${idx + 1}: ${img.title}\nИсточник: ${img.source} (${img.author})\nСсылка: ${img.url}\n\n`;
    });
  }

  return enrichedText;
};
