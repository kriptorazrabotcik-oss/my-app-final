import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { exportToWord, exportToPDF, exportPracticalReportToWord } from './utils/exportService';
import { 
  buildAdvancedPrompt, 
  callOpenAI, 
  callGemini, 
  callClaude, 
  parseStructuredResponse,
  callMultipleAI 
} from './utils/aiService';
import { generateTitlePage, validateGOST } from './utils/gostFormatter';
import { buildPracticalReportPrompt, validateReportStructure, enhanceReportWithElements } from './utils/practicalReportService';
import { 
  buildChapterPrompt, 
  insertParagraphIndents, 
  parseChapterResponse, 
  createGenerationSession, 
  assembleDocument, 
  calculateProgress,
  type GenerationSession 
} from './utils/chapterGeneratorService';
import { 
  buildQualityCheckPrompt, 
  buildTextImprovementPrompt, 
  parseQualityAnalysis 
} from './utils/textImprovementService';
import {
  generateWorkPlan,
  buildOrchestrationPrompt,
  type WorkPlan,
  type DocumentQualityMetrics,
} from './utils/aiOrchestratorService';
import {
  buildProblemSolvingPrompt,
  parseProblemSolution,
  type ProblemSolvingRequest,
  type ProblemSolution,
} from './utils/problemSolverService';
import {
  buildPlagiarismCheckPrompt,
  parsePlagiarismResult,
  buildTextRewritingPrompt,
  generatePlagiarismReport,
  type PlagiarismCheckResult,
} from './utils/plagiarismCheckerService';
import './App.css';

type AIProvider = 'openai' | 'gemini' | 'claude';
type WorkMode = 'coursework' | 'practical-report';

interface Chapter {
  id: string;
  title: string;
  pages: number;
}

interface PracticalReportFormData {
  workType: 'practice' | 'internship' | 'project';
  duration: 'short' | 'medium' | 'long';
  department: string;
  topic: string;
  supervisor: string;
  goals: string;
  tasks: string;
  results: string;
  pages: number;
  provider: AIProvider[];
  includeConclusion: boolean;
  includeRecommendations: boolean;
}

interface FormData {
  topic: string;
  discipline: string;
  pages: number;
  gost: string;
  additional: string;
  provider: AIProvider[];
  tone: 'academic' | 'simple' | 'formal';
  includeExamples: boolean;
  includeBibliography: boolean;
  includeFigures: boolean;
  academicLevel: 'bachelor' | 'master' | 'phd';
  author: string;
  university: string;
  chapters: Chapter[];
  practicalPart: string;
  uploadedImages: File[];
}

function App() {
  const [workMode, setWorkMode] = useState<WorkMode>('coursework');
  
  const [apiKeys, setApiKeys] = useState<Record<AIProvider, string>>({
    openai: localStorage.getItem('api_openai') || '',
    gemini: localStorage.getItem('api_gemini') || '',
    claude: localStorage.getItem('api_claude') || '',
  });

  const [showAPISettings, setShowAPISettings] = useState(false);
  const [showChapterEditor, setShowChapterEditor] = useState(false);

  const [formData, setFormData] = useState<FormData>({
    topic: 'Влияние AI на экономику',
    discipline: 'Экономика',
    pages: 20,
    gost: 'ГОСТ Р 7.0.97-2016',
    additional: 'Добавить примеры валютного рынка',
    provider: ['openai'],
    tone: 'academic',
    includeExamples: true,
    includeBibliography: true,
    includeFigures: true,
    academicLevel: 'bachelor',
    author: 'Студент',
    university: 'МГУ им. Ломоносова',
    chapters: [
      { id: '1', title: 'Теория и основные концепции', pages: 5 },
      { id: '2', title: 'Практическое применение', pages: 6 },
      { id: '3', title: 'Анализ результатов', pages: 5 },
    ],
    practicalPart: '',
    uploadedImages: [],
  });

  const [result, setResult] = useState('');
  const [aiResults, setAiResults] = useState<Array<{ provider: string; text: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [gostValidation, setGostValidation] = useState<any>(null);
  const [selectedTab, setSelectedTab] = useState('preview');
  const [selectedAI, setSelectedAI] = useState(0);

  // Состояние для пошагового создания глав
  const [generationSession, setGenerationSession] = useState<GenerationSession | null>(null);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generatingChapter, setGeneratingChapter] = useState<number | null>(null);
  const [qualityAnalysis, setQualityAnalysis] = useState<any>(null);
  const [showChapterGeneration, setShowChapterGeneration] = useState(false);

  // Состояние для ИИ-менеджера
  const [workPlan, setWorkPlan] = useState<WorkPlan | null>(null);
  const [orchestratorReport, setOrchestratorReport] = useState('');
  const [showOrchestratorMode, setShowOrchestratorMode] = useState(false);

  // Состояние для решения задач
  const [problemInput, setProblemInput] = useState('');
  const [solvedProblems, setSolvedProblems] = useState<ProblemSolution[]>([]);
  const [showProblemSolver, setShowProblemSolver] = useState(false);

  // Состояние для проверки плагиата
  const [plagiarismResult, setPlagiarismResult] = useState<PlagiarismCheckResult | null>(null);
  const [plagiarismReport, setPlagiarismReport] = useState('');
  const [showPlagiarismCheck, setShowPlagiarismCheck] = useState(false);

  // Состояние для практического отчета
  const [practicalReportForm, setPracticalReportForm] = useState<PracticalReportFormData>({
    workType: 'practice',
    duration: 'medium',
    department: 'Кафедра информатики',
    topic: 'Разработка веб-приложения для управления проектами',
    supervisor: 'Иванов И.И.',
    goals: 'Получить практические навыки разработки веб-приложений',
    tasks: 'Изучить технологии, проектировать, разработать, протестировать приложение',
    results: 'Успешно разработано полнофункциональное приложение',
    pages: 25,
    provider: ['gemini'],
    includeConclusion: true,
    includeRecommendations: true,
  });
  const [practicalResult, setPracticalResult] = useState('');
  const [practicalValidation, setPracticalValidation] = useState<any>(null);

  const saveAPIKey = (provider: AIProvider, key: string) => {
    const newKeys = { ...apiKeys, [provider]: key };
    setApiKeys(newKeys);
    localStorage.setItem(`api_${provider}`, key);
  };

  const handleFormChange = (key: keyof FormData, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const toggleProvider = (provider: AIProvider) => {
    setFormData((prev) => {
      const providers = prev.provider.includes(provider)
        ? prev.provider.filter((p) => p !== provider)
        : [...prev.provider, provider];
      return { ...prev, provider: providers };
    });
  };

  const updateChapter = (id: string, field: string, value: any) => {
    const updatedChapters = formData.chapters.map((ch) =>
      ch.id === id ? { ...ch, [field]: value } : ch
    );
    setFormData((prev) => ({ ...prev, chapters: updatedChapters }));
  };

  const addChapter = () => {
    const newId = String(formData.chapters.length + 1);
    const newChapter: Chapter = {
      id: newId,
      title: `Глава ${newId}`,
      pages: 4,
    };
    setFormData((prev) => ({ ...prev, chapters: [...prev.chapters, newChapter] }));
  };

  const removeChapter = (id: string) => {
    if (formData.chapters.length > 1) {
      setFormData((prev) => ({
        ...prev,
        chapters: prev.chapters.filter((ch) => ch.id !== id),
      }));
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setFormData((prev) => ({ ...prev, uploadedImages: [...prev.uploadedImages, ...files] }));
  };

  const generateCourse = async () => {
    if (formData.provider.length === 0) {
      setError('Пожалуйста выбери хотя бы один AI провайдер');
      return;
    }

    const hasValidKey = formData.provider.some((p) => apiKeys[p]);
    if (!hasValidKey) {
      setError('Установи API ключ для выбранного провайдера');
      return;
    }

    setLoading(true);
    setError('');
    setResult('');
    setAiResults([]);

    try {
      const prompt = buildAdvancedPrompt({
        topic: formData.topic,
        discipline: formData.discipline,
        pages: formData.pages,
        tone: formData.tone,
        includeExamples: formData.includeExamples,
        includeBibliography: formData.includeBibliography,
        includeFigures: formData.includeFigures,
        additionalRequirements: formData.additional,
        chapters: formData.chapters,
        practicalPart: formData.practicalPart,
        academicLevel: formData.academicLevel,
      });

      const providersToUse = formData.provider
        .filter((p) => apiKeys[p])
        .map((p) => ({ name: p, apiKey: apiKeys[p] }));

      if (providersToUse.length > 1) {
        const results = await callMultipleAI(prompt, providersToUse as any);
        setAiResults(results);
        setResult(results[0]?.text || 'Нет ответа');
      } else {
        const provider = providersToUse[0];
        let text = '';
        if (provider.name === 'openai') {
          text = await callOpenAI(prompt, apiKeys.openai, 'gpt-4o-mini', 0.7, 6000);
        } else if (provider.name === 'gemini') {
          text = await callGemini(prompt, apiKeys.gemini, 0.7, 6000);
        } else if (provider.name === 'claude') {
          text = await callClaude(prompt, apiKeys.claude, 'claude-3-haiku-20240307', 0.7, 6000);
        }
        setAiResults([{ provider: provider.name, text }]);
        setResult(text);
      }

      const validation = validateGOST(result);
      setGostValidation(validation);
    } catch (err: any) {
      const errorMsg = err.message || 'Ошибка генерации';
      console.error('Full error:', err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleExportWord = async () => {
    if (workMode === 'coursework') {
      if (!result) return;
      exportToWord(result, formData.topic, formData.author, `курсовая_${Date.now()}.docx`);
    } else {
      if (!practicalResult) return;
      await exportPracticalReportToWord(
        practicalResult,
        practicalReportForm.topic,
        'Студент',
        practicalReportForm.supervisor,
        `отчет_по_практике_${Date.now()}.docx`
      );
    }
  };

  const handleExportPDF = () => {
    if (workMode === 'coursework') {
      if (!result) return;
      exportToPDF(result, formData.topic, `курсовая_${Date.now()}.pdf`);
    } else {
      if (!practicalResult) return;
      exportToPDF(practicalResult, practicalReportForm.topic, `отчет_по_практике_${Date.now()}.pdf`);
    }
  };

  const generatePracticalReport = async () => {
    if (practicalReportForm.provider.length === 0) {
      setError('Пожалуйста выбери хотя бы один AI провайдер');
      return;
    }

    const hasValidKey = practicalReportForm.provider.some((p) => apiKeys[p]);
    if (!hasValidKey) {
      setError('Установи API ключ для выбранного провайдера');
      return;
    }

    setLoading(true);
    setError('');
    setPracticalResult('');

    try {
      const prompt = buildPracticalReportPrompt({
        workType: practicalReportForm.workType,
        duration: practicalReportForm.duration,
        department: practicalReportForm.department,
        topic: practicalReportForm.topic,
        supervisor: practicalReportForm.supervisor,
        goals: practicalReportForm.goals,
        tasks: practicalReportForm.tasks,
        results: practicalReportForm.results,
        pages: practicalReportForm.pages,
        includeConclusion: practicalReportForm.includeConclusion,
        includeRecommendations: practicalReportForm.includeRecommendations,
      });

      const provider = practicalReportForm.provider[0];
      let text = '';

      if (provider === 'openai') {
        text = await callOpenAI(prompt, apiKeys.openai, 'gpt-4o-mini', 0.7, 8000);
      } else if (provider === 'gemini') {
        text = await callGemini(prompt, apiKeys.gemini, 0.7, 8000);
      } else if (provider === 'claude') {
        text = await callClaude(prompt, apiKeys.claude, 'claude-3-haiku-20240307', 0.7, 8000);
      }

      // Улучши отчет
      const enhanced = enhanceReportWithElements(text, true, true);
      setPracticalResult(enhanced);

      // Валидируй структуру отчета
      const validation = validateReportStructure(enhanced);
      setPracticalValidation(validation);

    } catch (err: any) {
      const errorMsg = err.message || 'Ошибка генерации отчета';
      console.error('Report generation error:', err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handlePracticalReportChange = (key: keyof PracticalReportFormData, value: any) => {
    setPracticalReportForm((prev) => ({ ...prev, [key]: value }));
  };

  const togglePracticalProvider = (provider: AIProvider) => {
    setPracticalReportForm((prev) => {
      const providers = prev.provider.includes(provider)
        ? prev.provider.filter((p) => p !== provider)
        : [...prev.provider, provider];
      return { ...prev, provider: providers };
    });
  };

  const generateChapterByChapter = async () => {
    if (formData.provider.length === 0) {
      setError('Пожалуйста выбери хотя бы один AI провайдер');
      return;
    }

    const hasValidKey = formData.provider.some((p) => apiKeys[p]);
    if (!hasValidKey) {
      setError('Установи API ключ для выбранного провайдера');
      return;
    }

    setLoading(true);
    setError('');
    setResult('');
    setGeneratingChapter(0);

    try {
      // Создай сессию генерации
      const chapterTitles = formData.chapters.map(ch => ch.title);
      const session = createGenerationSession(formData.topic, chapterTitles);
      setGenerationSession(session);

      let completeText = '';
      const provider = formData.provider[0];
      const totalPages = formData.pages;

      // Генерируй каждую главу последовательно
      for (let i = 0; i < formData.chapters.length; i++) {
        setGeneratingChapter(i);
        const chapter = formData.chapters[i];

        const prompt = buildChapterPrompt({
          chapterNumber: i + 1,
          totalChapters: formData.chapters.length,
          topic: formData.topic,
          discipline: formData.discipline,
          chapterTitle: chapter.title,
          pages: totalPages,
          tone: formData.tone,
          includeExamples: formData.includeExamples,
          includeFigures: formData.includeFigures,
          previousContent: i > 0 ? completeText.substring(Math.max(0, completeText.length - 500)) : undefined,
        });

        let chapterText = '';

        if (provider === 'openai') {
          chapterText = await callOpenAI(prompt, apiKeys.openai, 'gpt-4o-mini', 0.7, 6000);
        } else if (provider === 'gemini') {
          chapterText = await callGemini(prompt, apiKeys.gemini, 0.7, 6000);
        } else if (provider === 'claude') {
          chapterText = await callClaude(prompt, apiKeys.claude, 'claude-3-haiku-20240307', 0.7, 6000);
        }

        // Добавь красные отступы к абзацам
        chapterText = insertParagraphIndents(chapterText);
        completeText += `\n\n## ${chapter.title}\n\n${chapterText}`;

        // Обнови прогресс
        const progress = Math.round(((i + 1) / formData.chapters.length) * 100);
        setGenerationProgress(progress);
      }

      // Финализируй документ
      setResult(completeText);

      // Валидируй ГОСТ
      const validation = validateGOST(completeText);
      setGostValidation(validation);

    } catch (err: any) {
      const errorMsg = err.message || 'Ошибка при генерации глав';
      console.error('Chapter generation error:', err);
      setError(errorMsg);
    } finally {
      setLoading(false);
      setGeneratingChapter(null);
      setGenerationProgress(0);
    }
  };

  const checkTextQuality = async () => {
    const textToCheck = workMode === 'coursework' ? result : practicalResult;
    if (!textToCheck || textToCheck.length < 100) {
      setError('Недостаточно текста для анализа');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const provider = workMode === 'coursework' ? formData.provider[0] : practicalReportForm.provider[0];
      const apiKey = apiKeys[provider];

      const prompt = buildQualityCheckPrompt(textToCheck);

      let analysisText = '';

      if (provider === 'openai') {
        analysisText = await callOpenAI(prompt, apiKey, 'gpt-4o-mini', 0.5, 2000);
      } else if (provider === 'gemini') {
        analysisText = await callGemini(prompt, apiKey, 0.5, 2000);
      } else if (provider === 'claude') {
        analysisText = await callClaude(prompt, apiKey, 'claude-3-haiku-20240307', 0.5, 2000);
      }

      const analysis = parseQualityAnalysis(analysisText);
      setQualityAnalysis(analysis);

    } catch (err: any) {
      const errorMsg = err.message || 'Ошибка при анализе качества';
      console.error('Quality check error:', err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const initializeOrchestratorMode = async () => {
    setShowOrchestratorMode(true);
    setError('');

    try {
      const plan = generateWorkPlan({
        topic: formData.topic,
        discipline: formData.discipline,
        pages: formData.pages,
        chapters: formData.chapters.length,
        workType: 'coursework',
      });

      setWorkPlan(plan);

      const provider = formData.provider[0];
      const apiKey = apiKeys[provider];

      if (!apiKey) {
        setError('Установи API ключ для использования ИИ-менеджера');
        return;
      }

      const prompt = buildOrchestrationPrompt(plan);
      let reportText = '';

      if (provider === 'openai') {
        reportText = await callOpenAI(prompt, apiKey, 'gpt-4o-mini', 0.7, 3000);
      } else if (provider === 'gemini') {
        reportText = await callGemini(prompt, apiKey, 0.7, 3000);
      } else if (provider === 'claude') {
        reportText = await callClaude(prompt, apiKey, 'claude-3-haiku-20240307', 0.7, 3000);
      }

      setOrchestratorReport(reportText);
    } catch (err: any) {
      setError(err.message || 'Ошибка при инициализации ИИ-менеджера');
    }
  };

  const solveProblem = async () => {
    if (!problemInput.trim()) {
      setError('Введи условие задачи');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const provider = formData.provider[0];
      const apiKey = apiKeys[provider];

      if (!apiKey) {
        setError('Установи API ключ');
        return;
      }

      const request: ProblemSolvingRequest = {
        discipline: formData.discipline,
        problem: problemInput,
        problemType: 'calculation',
        difficulty: 'medium',
        includeExplanation: true,
        includeSteps: true,
      };

      const prompt = buildProblemSolvingPrompt(request);
      let solutionText = '';

      if (provider === 'openai') {
        solutionText = await callOpenAI(prompt, apiKey, 'gpt-4o-mini', 0.7, 4000);
      } else if (provider === 'gemini') {
        solutionText = await callGemini(prompt, apiKey, 0.7, 4000);
      } else if (provider === 'claude') {
        solutionText = await callClaude(prompt, apiKey, 'claude-3-haiku-20240307', 0.7, 4000);
      }

      const solution = parseProblemSolution(problemInput, solutionText, formData.discipline);
      setSolvedProblems([...solvedProblems, solution]);
      setProblemInput('');
    } catch (err: any) {
      setError(err.message || 'Ошибка при решении задачи');
    } finally {
      setLoading(false);
    }
  };

  const checkForPlagiarism = async () => {
    const textToCheck = result || practicalResult;
    if (!textToCheck || textToCheck.length < 200) {
      setError('Текст слишком короткий для проверки на плагиат');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const provider = formData.provider[0];
      const apiKey = apiKeys[provider];

      if (!apiKey) {
        setError('Установи API ключ');
        return;
      }

      const prompt = buildPlagiarismCheckPrompt(textToCheck);
      let checkText = '';

      if (provider === 'openai') {
        checkText = await callOpenAI(prompt, apiKey, 'gpt-4o-mini', 0.5, 2000);
      } else if (provider === 'gemini') {
        checkText = await callGemini(prompt, apiKey, 0.5, 2000);
      } else if (provider === 'claude') {
        checkText = await callClaude(prompt, apiKey, 'claude-3-haiku-20240307', 0.5, 2000);
      }

      const plagiarismData = parsePlagiarismResult(checkText);
      setPlagiarismResult(plagiarismData);
      setPlagiarismReport(generatePlagiarismReport(plagiarismData));
    } catch (err: any) {
      setError(err.message || 'Ошибка при проверке на плагиат');
    } finally {
      setLoading(false);
    }
  };

  const improvePlagiarizedText = async () => {
    if (!result) {
      setError('Нет текста для переписания');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const provider = formData.provider[0];
      const apiKey = apiKeys[provider];

      const prompt = buildTextRewritingPrompt(result, 85);
      let improvedText = '';

      if (provider === 'openai') {
        improvedText = await callOpenAI(prompt, apiKey, 'gpt-4o-mini', 0.7, 6000);
      } else if (provider === 'gemini') {
        improvedText = await callGemini(prompt, apiKey, 0.7, 6000);
      } else if (provider === 'claude') {
        improvedText = await callClaude(prompt, apiKey, 'claude-3-haiku-20240307', 0.7, 6000);
      }

      setResult(improvedText);
      setError('');
      alert('Текст переписан для повышения оригинальности!');
    } catch (err: any) {
      setError(err.message || 'Ошибка при переписании текста');
    } finally {
      setLoading(false);
    }
  };

  const chartData = formData.chapters.map((ch) => ({
    name: ch.title.substring(0, 12),
    value: ch.pages,
  }));

  return (
    <div className="app-container">
      <div className="glass-background">
        <div className="glass-blob glass-blob-1"></div>
        <div className="glass-blob glass-blob-2"></div>
        <div className="glass-blob glass-blob-3"></div>
      </div>

      <div className="app-content">
        <header className="app-header">
          <div className="header-content">
            <h1 className="app-title">
              📚 Генератор работ <span className="gradient-text">Pro v3.0</span>
            </h1>
            <p className="app-subtitle">ГОСТ РФ + AI Gemini + Курсовые & Отчеты</p>
            <div className="mode-selector">
              <button 
                className={`mode-btn ${workMode === 'coursework' ? 'active' : ''}`}
                onClick={() => setWorkMode('coursework')}
              >
                📖 Курсовая
              </button>
              <button 
                className={`mode-btn ${workMode === 'practical-report' ? 'active' : ''}`}
                onClick={() => setWorkMode('practical-report')}
              >
                📋 Отчет по практике
              </button>
              {workMode === 'coursework' && (
                <>
                  <button 
                    className="mode-btn secondary"
                    onClick={() => setShowOrchestratorMode(!showOrchestratorMode)}
                  >
                    🤖 ИИ Менеджер
                  </button>
                  <button 
                    className="mode-btn secondary"
                    onClick={() => setShowProblemSolver(!showProblemSolver)}
                  >
                    🧮 Решить задачу
                  </button>
                  <button 
                    className="mode-btn secondary"
                    onClick={() => setShowPlagiarismCheck(!showPlagiarismCheck)}
                  >
                    🔍 Антиплагиат
                  </button>
                </>
              )}
            </div>
          </div>
          <button className="settings-btn" onClick={() => setShowAPISettings(!showAPISettings)}>
            ⚙️
          </button>
        </header>

        {showAPISettings && (
          <div className="glass-modal" onClick={() => setShowAPISettings(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>API ключи (сохраняются локально)</h2>
              {(['openai', 'gemini', 'claude'] as AIProvider[]).map((provider) => (
                <div key={provider} className="api-key-input">
                  <label>{provider.toUpperCase()}</label>
                  <input
                    type="password"
                    placeholder={`sk-... для ${provider}`}
                    value={apiKeys[provider]}
                    onChange={(e) => saveAPIKey(provider, e.target.value)}
                  />
                  {apiKeys[provider] && <span className="check-mark">✓</span>}
                </div>
              ))}
              <button className="modal-close" onClick={() => setShowAPISettings(false)}>
                Готово
              </button>
            </div>
          </div>
        )}

        <div className="main-grid">
          {/* Left Form Panel - Conditional Rendering */}
          {workMode === 'coursework' ? (
          <div className="form-panel glass-panel">
            <h2 className="panel-title">📝 Параметры</h2>

            <div className="form-section">
              <label>Автор</label>
              <input
                type="text"
                value={formData.author}
                onChange={(e) => handleFormChange('author', e.target.value)}
                className="glass-input"
              />
            </div>

            <div className="form-section">
              <label>ВУЗ</label>
              <input
                type="text"
                value={formData.university}
                onChange={(e) => handleFormChange('university', e.target.value)}
                className="glass-input"
              />
            </div>

            <div className="form-section">
              <label>Тема</label>
              <textarea
                value={formData.topic}
                onChange={(e) => handleFormChange('topic', e.target.value)}
                className="glass-input glass-textarea"
                rows={3}
              />
            </div>

            <div className="form-row">
              <div className="form-section">
                <label>Дисциплина</label>
                <select
                  value={formData.discipline}
                  onChange={(e) => handleFormChange('discipline', e.target.value)}
                  className="glass-input"
                >
                  <optgroup label="Гуманитарные">
                    <option>Экономика</option>
                    <option>История</option>
                    <option>Право</option>
                    <option>Философия</option>
                    <option>Литература</option>
                    <option>Языкознание</option>
                    <option>Психология</option>
                    <option>Социология</option>
                    <option>Политология</option>
                    <option>Культурология</option>
                  </optgroup>
                  <optgroup label="Естественные">
                    <option>Математика</option>
                    <option>Физика</option>
                    <option>Химия</option>
                    <option>Биология</option>
                    <option>География</option>
                    <option>Геология</option>
                    <option>Экология</option>
                    <option>Астрономия</option>
                  </optgroup>
                  <optgroup label="Технические">
                    <option>Информатика</option>
                    <option>Программирование</option>
                    <option>Инженерия</option>
                    <option>Архитектура</option>
                    <option>Электроника</option>
                    <option>Механика</option>
                    <option>Телекоммуникации</option>
                  </optgroup>
                  <optgroup label="Бизнес и управление">
                    <option>Менеджмент</option>
                    <option>Маркетинг</option>
                    <option>Финансы</option>
                    <option>HR (Управление кадрами)</option>
                    <option>Логистика</option>
                    <option>Предпринимательство</option>
                  </optgroup>
                  <optgroup label="Медицина и спорт">
                    <option>Медицина</option>
                    <option>Анатомия</option>
                    <option>Физиология</option>
                    <option>Фармакология</option>
                    <option>Физическая культура</option>
                    <option>Спортивная медицина</option>
                  </optgroup>
                  <optgroup label="Искусство и дизайн">
                    <option>Искусство</option>
                    <option>Дизайн</option>
                    <option>Музыка</option>
                    <option>Кино</option>
                    <option>Фотография</option>
                  </optgroup>
                </select>
              </div>

              <div className="form-section">
                <label>Объём (стр)</label>
                <input
                  type="number"
                  value={formData.pages}
                  onChange={(e) => handleFormChange('pages', Number(e.target.value))}
                  min={5}
                  className="glass-input"
                />
              </div>
            </div>

            {/* AI Provider Selection */}
            <div className="form-section">
              <label>🤖 Выбери AI (можно несколько)</label>
              <div className="ai-selector">
                {['openai', 'gemini', 'claude'].map((p: any) => (
                  <button
                    key={p}
                    className={`ai-btn ${formData.provider.includes(p) ? 'active' : ''}`}
                    onClick={() => toggleProvider(p as AIProvider)}
                  >
                    {p === 'openai' && '🤖 OpenAI'}
                    {p === 'gemini' && '🆓 Gemini'}
                    {p === 'claude' && '🔄 Claude'}
                  </button>
                ))}
              </div>
            </div>

            {/* Chapters Editor */}
            <div className="form-section">
              <label>📖 Главы ({formData.chapters.length})</label>
              <button className="expand-btn" onClick={() => setShowChapterEditor(!showChapterEditor)}>
                {showChapterEditor ? 'Скрыть' : 'Редактировать'} ▼
              </button>
              {showChapterEditor && (
                <div className="chapters-editor">
                  {formData.chapters.map((ch) => (
                    <div key={ch.id} className="chapter-item">
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) => updateChapter(ch.id, 'title', e.target.value)}
                        className="glass-input glass-input-small"
                        placeholder="Название главы"
                      />
                      <input
                        type="number"
                        value={ch.pages}
                        onChange={(e) => updateChapter(ch.id, 'pages', Number(e.target.value))}
                        className="glass-input glass-input-small"
                        placeholder="Стр"
                        min={1}
                      />
                      {formData.chapters.length > 1 && (
                        <button
                          className="delete-btn"
                          onClick={() => removeChapter(ch.id)}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  <button className="add-chapter-btn" onClick={addChapter}>
                    + Добавить главу
                  </button>
                </div>
              )}
            </div>

            {/* Practical Part */}
            <div className="form-section">
              <label>📌 Практическая часть</label>
              <textarea
                value={formData.practicalPart}
                onChange={(e) => handleFormChange('practicalPart', e.target.value)}
                placeholder="Например: проанализировать данные, решить задачу, привести примеры..."
                className="glass-input glass-textarea"
                rows={3}
              />
            </div>

            {/* Image Upload */}
            <div className="form-section">
              <label>🖼️ Загрузи фото (вставятся в работу)</label>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleImageUpload}
                className="file-input"
              />
              {formData.uploadedImages.length > 0 && (
                <div className="uploaded-images">
                  {formData.uploadedImages.map((img, idx) => (
                    <span key={idx} className="image-tag">
                      📷 {img.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Style & Options */}
            <div className="form-row">
              <div className="form-section">
                <label>Стиль</label>
                <select
                  value={formData.tone}
                  onChange={(e) => handleFormChange('tone', e.target.value as any)}
                  className="glass-input"
                >
                  <option value="academic">Академический</option>
                  <option value="simple">Простой</option>
                  <option value="formal">Формальный</option>
                </select>
              </div>

              <div className="form-section">
                <label>Уровень</label>
                <select
                  value={formData.academicLevel}
                  onChange={(e) => handleFormChange('academicLevel', e.target.value as any)}
                  className="glass-input"
                >
                  <option value="bachelor">Бакалавр</option>
                  <option value="master">Магистр</option>
                  <option value="phd">Кандидат наук</option>
                </select>
              </div>
            </div>

            <div className="checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.includeExamples}
                  onChange={(e) => handleFormChange('includeExamples', e.target.checked)}
                />
                Примеры
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.includeBibliography}
                  onChange={(e) => handleFormChange('includeBibliography', e.target.checked)}
                />
                Библиография
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.includeFigures}
                  onChange={(e) => handleFormChange('includeFigures', e.target.checked)}
                />
                Таблицы и рисунки
              </label>
            </div>

            <button className="generate-btn" onClick={generateCourse} disabled={loading}>
              {loading ? '⏳ Генерируется...' : '🚀 Сгенерировать'}
            </button>

            {workMode === 'coursework' && (
              <button 
                className="generate-btn secondary" 
                onClick={generateChapterByChapter} 
                disabled={loading}
              >
                {loading && generatingChapter !== null ? `📖 Глава ${generatingChapter + 1}/${formData.chapters.length}...` : '📖 Главы по очереди'}
              </button>
            )}

            {result && (
              <button 
                className="generate-btn secondary" 
                onClick={checkTextQuality} 
                disabled={loading}
              >
                {loading ? '⏳ Анализ...' : '✓ Проверить качество'}
              </button>
            )}

            {error && <div className="error-message">{error}</div>}
          </div>
          ) : (
          <div className="form-panel glass-panel">
            <h2 className="panel-title">📋 Отчет по практике</h2>

            <div className="form-section">
              <label>Тип работы</label>
              <select
                value={practicalReportForm.workType}
                onChange={(e) => handlePracticalReportChange('workType', e.target.value as any)}
                className="glass-input"
              >
                <option value="practice">Учебная практика</option>
                <option value="internship">Производственная практика</option>
                <option value="project">Курсовой проект</option>
              </select>
            </div>

            <div className="form-section">
              <label>Период практики</label>
              <select
                value={practicalReportForm.duration}
                onChange={(e) => handlePracticalReportChange('duration', e.target.value as any)}
                className="glass-input"
              >
                <option value="short">2 недели</option>
                <option value="medium">1 месяц</option>
                <option value="long">1 семестр</option>
              </select>
            </div>

            <div className="form-section">
              <label>Кафедра/Отдел</label>
              <input
                type="text"
                value={practicalReportForm.department}
                onChange={(e) => handlePracticalReportChange('department', e.target.value)}
                className="glass-input"
              />
            </div>

            <div className="form-section">
              <label>Тема практики</label>
              <textarea
                value={practicalReportForm.topic}
                onChange={(e) => handlePracticalReportChange('topic', e.target.value)}
                className="glass-input glass-textarea"
                rows={3}
              />
            </div>

            <div className="form-section">
              <label>Научный руководитель</label>
              <input
                type="text"
                value={practicalReportForm.supervisor}
                onChange={(e) => handlePracticalReportChange('supervisor', e.target.value)}
                className="glass-input"
              />
            </div>

            <div className="form-section">
              <label>Цели практики</label>
              <textarea
                value={practicalReportForm.goals}
                onChange={(e) => handlePracticalReportChange('goals', e.target.value)}
                className="glass-input glass-textarea"
                rows={2}
              />
            </div>

            <div className="form-section">
              <label>Задачи, выполненные на практике</label>
              <textarea
                value={practicalReportForm.tasks}
                onChange={(e) => handlePracticalReportChange('tasks', e.target.value)}
                className="glass-input glass-textarea"
                rows={2}
              />
            </div>

            <div className="form-section">
              <label>Результаты и достижения</label>
              <textarea
                value={practicalReportForm.results}
                onChange={(e) => handlePracticalReportChange('results', e.target.value)}
                className="glass-input glass-textarea"
                rows={2}
              />
            </div>

            <div className="form-row">
              <div className="form-section">
                <label>Объём (стр)</label>
                <input
                  type="number"
                  value={practicalReportForm.pages}
                  onChange={(e) => handlePracticalReportChange('pages', Number(e.target.value))}
                  min={15}
                  className="glass-input"
                />
              </div>
            </div>

            <div className="form-section">
              <label>🤖 Выбери AI</label>
              <div className="ai-selector">
                {['openai', 'gemini', 'claude'].map((p: any) => (
                  <button
                    key={p}
                    className={`ai-btn ${practicalReportForm.provider.includes(p) ? 'active' : ''}`}
                    onClick={() => togglePracticalProvider(p as AIProvider)}
                  >
                    {p === 'openai' && '🤖 OpenAI'}
                    {p === 'gemini' && '🆓 Gemini'}
                    {p === 'claude' && '🔄 Claude'}
                  </button>
                ))}
              </div>
            </div>

            <div className="checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={practicalReportForm.includeConclusion}
                  onChange={(e) => handlePracticalReportChange('includeConclusion', e.target.checked)}
                />
                Заключение
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={practicalReportForm.includeRecommendations}
                  onChange={(e) => handlePracticalReportChange('includeRecommendations', e.target.checked)}
                />
                Рекомендации
              </label>
            </div>

            <button className="generate-btn" onClick={generatePracticalReport} disabled={loading}>
              {loading ? '⏳ Генерируется...' : '🚀 Создать отчет'}
            </button>

            {error && <div className="error-message">{error}</div>}
          </div>
          )}

          {/* Right Preview Panel */}
          <div className="preview-panel glass-panel">
            <div className="preview-tabs">
              <button
                className={`tab-btn ${selectedTab === 'preview' ? 'active' : ''}`}
                onClick={() => setSelectedTab('preview')}
              >
                📄 Текст
              </button>
              <button
                className={`tab-btn ${selectedTab === 'analytics' ? 'active' : ''}`}
                onClick={() => setSelectedTab('analytics')}
              >
                📊 Графики
              </button>
              <button
                className={`tab-btn ${selectedTab === 'quality' ? 'active' : ''}`}
                onClick={() => setSelectedTab('quality')}
              >
                ✓ Качество
              </button>
              <button
                className={`tab-btn ${selectedTab === 'ai-compare' ? 'active' : ''}`}
                onClick={() => setSelectedTab('ai-compare')}
              >
                🤖 Сравнение AI
              </button>
              <button
                className={`tab-btn ${selectedTab === 'validation' ? 'active' : ''}`}
                onClick={() => setSelectedTab('validation')}
              >
                ✓ ГОСТ
              </button>
            </div>

            {selectedTab === 'preview' && (
              <div className="preview-content">
                {!result && !practicalResult ? (
                  <div className="empty-state">
                    <h3>📚 Готово для работы</h3>
                    <p>Заполни форму слева и нажми 🚀</p>
                  </div>
                ) : (
                  <>
                    <div className="preview-text">
                      <pre>{(workMode === 'coursework' ? result : practicalResult).substring(0, 1000)}...</pre>
                    </div>
                    <div className="export-buttons">
                      <button className="export-btn docx" onClick={handleExportWord}>
                        📄 Word
                      </button>
                      <button className="export-btn pdf" onClick={handleExportPDF}>
                        📕 PDF
                      </button>
                      <button
                        className="export-btn copy"
                        onClick={() => navigator.clipboard.writeText(workMode === 'coursework' ? result : practicalResult)}
                      >
                        📋 Скопировать
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {selectedTab === 'analytics' && (
              <div className="analytics-content">
                <h3>Распределение объёма по главам</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#0ea5e9" />
                  </BarChart>
                </ResponsiveContainer>

                <h3 style={{ marginTop: '20px' }}>Доля каждой главы</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      dataKey="value"
                      label={(e) => `${e.name}: ${e.value}стр`}
                    >
                      {chartData.map((_, idx) => (
                        <Cell key={idx} fill={['#0ea5e9', '#06b6d4', '#14b8a6', '#10b981'][idx % 4]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {selectedTab === 'quality' && (
              <div className="analytics-content">
                <h3>Проверка качества текста</h3>
                {!qualityAnalysis ? (
                  <p>Нажми на кнопку ✓ Проверить качество выше</p>
                ) : (
                  <div className="quality-analysis">
                    <div className="quality-score">
                      <div className="score-value" style={{ color: qualityAnalysis.score >= 70 ? '#10b981' : '#f59e0b' }}>
                        Оценка: {qualityAnalysis.score}/100
                      </div>
                      <div className="score-bar">
                        <div 
                          className="score-fill" 
                          style={{ 
                            width: `${qualityAnalysis.score}%`,
                            backgroundColor: qualityAnalysis.score >= 70 ? '#10b981' : '#f59e0b'
                          }}
                        ></div>
                      </div>
                    </div>

                    {qualityAnalysis.issues && qualityAnalysis.issues.length > 0 && (
                      <div className="quality-issues">
                        <h4>Проблемы:</h4>
                        <ul>
                          {qualityAnalysis.issues.slice(0, 5).map((issue: string, idx: number) => (
                            <li key={idx}>⚠️ {issue}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {qualityAnalysis.academicLevel && (
                      <div className="quality-info">
                        <p>Уровень академичности: {qualityAnalysis.academicLevel}/100</p>
                      </div>
                    )}

                    {qualityAnalysis.recommendations && qualityAnalysis.recommendations.length > 0 && (
                      <div className="quality-recommendations">
                        <h4>Рекомендации:</h4>
                        <ul>
                          {qualityAnalysis.recommendations.slice(0, 5).map((rec: string, idx: number) => (
                            <li key={idx}>💡 {rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {selectedTab === 'ai-compare' && (
              <div className="analytics-content">
                <h3>Результаты от разных AI</h3>
                {aiResults.length === 0 ? (
                  <p>Сгенерируй курсовую для сравнения</p>
                ) : (
                  <div className="ai-results">
                    <div className="ai-selector-tabs">
                      {aiResults.map((_, idx) => (
                        <button
                          key={idx}
                          className={`ai-tab ${selectedAI === idx ? 'active' : ''}`}
                          onClick={() => setSelectedAI(idx)}
                        >
                          {aiResults[idx].provider}
                        </button>
                      ))}
                    </div>
                    <div className="ai-text">
                      <pre>{aiResults[selectedAI]?.text.substring(0, 800)}...</pre>
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedTab === 'validation' && (
              <div className="validation-content">
                {workMode === 'coursework' ? (
                  gostValidation ? (
                    <>
                      <div className={`validation-status ${gostValidation.valid ? 'valid' : 'invalid'}`}>
                        {gostValidation.valid ? '✓ OK' : '✗ Проблемы'}
                      </div>
                      {gostValidation.errors.length > 0 && (
                        <div className="validation-errors">
                          <ul>
                            {gostValidation.errors.slice(0, 5).map((_: any, idx: number) => (
                              <li key={idx}>{gostValidation.errors[idx]}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  ) : (
                    <p>Сгенерируй результат</p>
                  )
                ) : (
                  practicalValidation ? (
                    <>
                      <div className={`validation-status ${practicalValidation.valid ? 'valid' : 'invalid'}`}>
                        {practicalValidation.valid ? '✓ Структура OK' : '⚠️ Требуется улучшение'}
                      </div>
                      <div className="validation-sections">
                        <h4>Найденные разделы:</h4>
                        <ul>
                          {practicalValidation.sections.map((section: string, idx: number) => (
                            <li key={idx}>✓ {section}</li>
                          ))}
                        </ul>
                      </div>
                      {practicalValidation.warnings.length > 0 && (
                        <div className="validation-warnings">
                          <h4>Рекомендации:</h4>
                          <ul>
                            {practicalValidation.warnings.map((warning: string, idx: number) => (
                              <li key={idx}>⚠️ {warning}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  ) : (
                    <p>Создай отчет для проверки</p>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="app-footer">
          <p>✨ Выбери AI • 📖 Кастом главы • 🖼️ Фото в работу • ✓ ГОСТ</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
