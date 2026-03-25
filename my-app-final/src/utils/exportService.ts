/**
 * Экспорт в Word (.docx) и PDF
 */
import jsPDF from 'jspdf';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

/**
 * Экспортирует текст в Word (.docx) с правильным форматом ГОСТ РФ
 */
export const exportToWord = async (
  content: string,
  title: string,
  author: string,
  filename: string = 'курсовая.docx'
): Promise<void> => {
  try {
    const docParagraphs: Paragraph[] = [];

    // Заголовок документа
    docParagraphs.push(
      new Paragraph({
        text: title.toUpperCase(),
        heading: HeadingLevel.HEADING_1,
        spacing: { 
          after: 200, 
          before: 0, 
          line: 360, 
          lineRule: 'auto' // 1.5 интервал
        },
        indent: { firstLine: 0 },
        alignment: 'center',
      })
    );

    // Автор
    docParagraphs.push(
      new Paragraph({
        text: `Автор: ${author}`,
        spacing: { 
          after: 400, 
          before: 0, 
          line: 360, 
          lineRule: 'auto' 
        },
        indent: { firstLine: 0 },
        alignment: 'left',
      })
    );

    // Пустая строка
    docParagraphs.push(
      new Paragraph({
        text: '',
        spacing: { after: 200, line: 360, lineRule: 'auto' },
      })
    );

    // Обработка содержимого
    const lines = content.split('\n');
    let currentParagraph = '';

    for (const line of lines) {
      const trimmed = line.trim();

      // Обнаружение заголовков секций [ВВЕДЕНИЕ], [ГЛАВА 1] и т.д.
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        // Сохранить предыдущий абзац
        if (currentParagraph.trim()) {
          docParagraphs.push(
            new Paragraph({
              text: currentParagraph.trim(),
              spacing: { 
                after: 200, 
                before: 0, 
                line: 360, 
                lineRule: 'auto' // 1.5 интервал
              },
              indent: { firstLine: 1250 }, // Отступ красной строки 1.25см
              alignment: 'both',
            })
          );
          currentParagraph = '';
        }

        // Новый заголовок секции
        const sectionTitle = trimmed.slice(1, -1);
        docParagraphs.push(
          new Paragraph({
            text: sectionTitle,
            heading: HeadingLevel.HEADING_2,
            spacing: { 
              after: 200, 
              before: 200, 
              line: 360, 
              lineRule: 'auto' 
            },
            indent: { firstLine: 0 },
            alignment: 'center',
          })
        );
      } else if (trimmed.length > 0) {
        // Добавить текст к текущему абзацу
        currentParagraph += (currentParagraph ? ' ' : '') + trimmed;
      } else if (currentParagraph.trim()) {
        // Пустая строка - завершить абзац
        docParagraphs.push(
          new Paragraph({
            text: currentParagraph.trim(),
            spacing: { 
              after: 200, 
              before: 0, 
              line: 360, 
              lineRule: 'auto' // 1.5 интервал
            },
            indent: { firstLine: 1250 }, // Отступ красной строки 1.25см
            alignment: 'both',
          })
        );
        currentParagraph = '';
      }
    }

    // Последний абзац
    if (currentParagraph.trim()) {
      docParagraphs.push(
        new Paragraph({
          text: currentParagraph.trim(),
          spacing: { 
            after: 200, 
            before: 0, 
            line: 360, 
            lineRule: 'auto' // 1.5 интервал
          },
          indent: { firstLine: 1250 }, // Отступ красной строки 1.25см
          alignment: 'both',
        })
      );
    }

    // Создать документ с правильными полями ГОСТ
    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1440,    // 2 см
                bottom: 1440, // 2 см
                left: 2160,   // 3 см (для переплёта)
                right: 1080,  // 1.5 см
              },
            },
          },
          children: docParagraphs,
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, filename);
  } catch (err) {
    // Fallback если docx не работает
    console.warn('DOCX generation failed, using text fallback', err);
    const textContent = `${title}\nАвтор: ${author}\n\n${content}`;
    const blob = new Blob([textContent], { 
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' 
    });
    downloadBlob(blob, filename);
  }
};

/**
 * Экспортирует текст в PDF
 */
export const exportToPDF = (
  content: string,
  title: string,
  filename: string = 'курсовая.pdf'
): void => {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 15;
  const lineHeight = 6;
  const maxWidth = pageWidth - 2 * margin;

  let yPosition = margin + 10;

  // Заголовок
  pdf.setFont('', 'bold');
  pdf.setFontSize(16);
  const titleLines = pdf.splitTextToSize(title.toUpperCase(), maxWidth);
  titleLines.forEach((line: string) => {
    if (yPosition > pageHeight - margin) {
      pdf.addPage();
      yPosition = margin;
    }
    pdf.text(line, margin, yPosition);
    yPosition += lineHeight + 2;
  });

  yPosition += 5;

  // Контент
  pdf.setFont('', 'normal');
  pdf.setFontSize(11);
  const contentLines = pdf.splitTextToSize(content, maxWidth);

  contentLines.forEach((line: string) => {
    if (yPosition > pageHeight - margin) {
      pdf.addPage();
      yPosition = margin;
    }
    pdf.text(line, margin, yPosition);
    yPosition += lineHeight;
  });

  pdf.save(filename);
};

/**
 * Помощник для скачивания файлов
 */
const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Генерирует CSV для таблиц
 */
export const generateCSV = (data: string[][], filename: string = 'data.csv'): void => {
  const csv = data.map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
};

/**
 * Экспортирует практический отчёт в Word с форматом ГОСТ
 */
export const exportPracticalReportToWord = async (
  content: string,
  title: string,
  author: string,
  supervisor: string,
  filename: string = 'отчет_по_практике.docx'
): Promise<void> => {
  try {
    const docParagraphs: Paragraph[] = [];

    // Мета информация
    docParagraphs.push(
      new Paragraph({
        text: title.toUpperCase(),
        heading: HeadingLevel.HEADING_1,
        spacing: { 
          after: 200, 
          before: 0, 
          line: 360, 
          lineRule: 'auto'
        },
        indent: { firstLine: 0 },
        alignment: 'center',
      })
    );

    docParagraphs.push(
      new Paragraph({
        text: `Автор: ${author}`,
        spacing: { 
          after: 100, 
          before: 0, 
          line: 360, 
          lineRule: 'auto' 
        },
        indent: { firstLine: 0 },
        alignment: 'left',
      })
    );

    docParagraphs.push(
      new Paragraph({
        text: `Научный руководитель: ${supervisor}`,
        spacing: { 
          after: 400, 
          before: 0, 
          line: 360, 
          lineRule: 'auto' 
        },
        indent: { firstLine: 0 },
        alignment: 'left',
      })
    );

    // Обработка содержимого отчета
    const lines = content.split('\n');
    let currentParagraph = '';

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        // Завершить текущий параграф
        if (currentParagraph.trim()) {
          docParagraphs.push(
            new Paragraph({
              text: currentParagraph.trim(),
              spacing: { 
                after: 200, 
                before: 0, 
                line: 360, 
                lineRule: 'auto'
              },
              indent: { firstLine: 1250 },
              alignment: 'both',
            })
          );
          currentParagraph = '';
        }

        // Добавить заголовок раздела
        const sectionTitle = trimmed.slice(1, -1);
        docParagraphs.push(
          new Paragraph({
            text: sectionTitle,
            heading: HeadingLevel.HEADING_2,
            spacing: { 
              after: 200, 
              before: 200, 
              line: 360, 
              lineRule: 'auto' 
            },
            indent: { firstLine: 0 },
            alignment: 'center',
          })
        );
      } else if (trimmed.length > 0) {
        currentParagraph += (currentParagraph ? ' ' : '') + trimmed;
      } else if (currentParagraph.trim()) {
        docParagraphs.push(
          new Paragraph({
            text: currentParagraph.trim(),
            spacing: { 
              after: 200, 
              before: 0, 
              line: 360, 
              lineRule: 'auto'
            },
            indent: { firstLine: 1250 },
            alignment: 'both',
          })
        );
        currentParagraph = '';
      }
    }

    // Последний параграф
    if (currentParagraph.trim()) {
      docParagraphs.push(
        new Paragraph({
          text: currentParagraph.trim(),
          spacing: { 
            after: 200, 
            before: 0, 
            line: 360, 
            lineRule: 'auto'
          },
          indent: { firstLine: 1250 },
          alignment: 'both',
        })
      );
    }

    // Создать документ
    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1440,    // 2 cm
                bottom: 1440, // 2 cm
                left: 2160,   // 3 cm
                right: 1080,  // 1.5 cm
              },
            },
          },
          children: docParagraphs,
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, filename);

  } catch (err) {
    console.error('Error exporting to Word:', err);
    throw err;
  }
};
