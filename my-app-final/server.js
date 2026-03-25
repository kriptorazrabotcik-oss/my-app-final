/**
 * Simple backend proxy for AI APIs (handles CORS-blocked providers)
 */
import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'dist')));

/**
 * Диагностика доступных моделей Gemini
 */
app.get('/api/models-check', async (req, res) => {
  try {
    const apiKey = req.query.key;
    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    console.log('Checking available models...');

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
      );
      const data = await response.json();
      
      if (!response.ok) {
        return res.status(response.status).json({ 
          error: data.error?.message || 'Unable to list models',
          available: false
        });
      }

      const modelNames = data.models?.map((m) => m.name) || [];
      return res.json({ 
        available: true,
        models: modelNames,
        count: modelNames.length
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Proxy для Gemini (обходит CORS)
 */
app.post('/api/gemini', async (req, res) => {
  try {
    const { prompt, apiKey, temperature = 0.7, maxTokens = 6000 } = req.body;

    console.log('\n=== GEMINI REQUEST ===');
    console.log('Prompt length:', prompt ? prompt.length : 'NO PROMPT');
    console.log('API Key exists:', !!apiKey);
    console.log('API Key length:', apiKey ? apiKey.length : 0);

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    // Try multiple models in order
    const models = [
      { name: 'gemini-3-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro:generateContent', format: 'content' },
      { name: 'gemini-3-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash:generateContent', format: 'content' },
      { name: 'gemini-2.5-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent', format: 'content' },
      { name: 'gemini-2.5-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', format: 'content' },
      { name: 'gemini-2.0-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', format: 'content' },
      { name: 'gemini-1.5-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent', format: 'content' },
      { name: 'gemini-1.5-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent', format: 'content' },
      { name: 'gemini-pro', url: 'https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent', format: 'content' },
      { name: 'text-bison', url: 'https://generativelanguage.googleapis.com/v1beta/models/text-bison:generateText', format: 'text' },
    ];

    let lastError = null;

    for (const model of models) {
      console.log(`\n📡 Trying model: ${model.name}...`);

      try {
        let body;
        if (model.format === 'content') {
          body = JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: Math.min(maxTokens, 8000),
              temperature: Math.min(temperature, 1),
            },
          });
        } else {
          body = JSON.stringify({
            prompt: { text: prompt },
            temperature: Math.min(temperature, 1),
            candidateCount: 1,
            maxOutputTokens: Math.min(maxTokens, 2000),
          });
        }

        const response = await fetch(`${model.url}?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        });

        const responseText = await response.text();
        console.log(`Response status: ${response.status}`);

        if (response.ok) {
          try {
            const data = JSON.parse(responseText);
            let text = '';

            if (model.format === 'content') {
              text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            } else {
              text = data.candidates?.[0]?.output || '';
            }

            if (text) {
              console.log(`✅ SUCCESS with ${model.name}! Text length: ${text.length}`);
              return res.json({ text, model: model.name });
            } else {
              console.log(`⚠️ ${model.name} returned empty text`);
              lastError = `Model ${model.name} returned empty response`;
              continue;
            }
          } catch (parseErr) {
            console.log(`⚠️ ${model.name} parse error: ${parseErr.message}`);
            lastError = parseErr.message;
            continue;
          }
        } else {
          console.log(`❌ ${model.name} failed: ${response.status}`);
          lastError = `${model.name}: ${response.status} - ${responseText.substring(0, 200)}`;
        }
      } catch (err) {
        console.log(`❌ ${model.name} error: ${err.message}`);
        lastError = err.message;
      }
    }

    // All models failed
    console.log('\n❌ All models failed!');
    return res.status(500).json({
      error: `Unable to reach any Gemini model. Last error: ${lastError}. Please check your API key and ensure it has access to Gemini models.`,
      models_tried: models.map(m => m.name),
    });

  } catch (err) {
    console.error('❌ Gemini proxy error:', err.message);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * Proxy для OpenAI
 */
app.post('/api/openai', async (req, res) => {
  try {
    const { prompt, apiKey, model = 'gpt-4o-mini', temperature = 0.7, maxTokens = 3000 } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature,
        max_tokens: maxTokens,
      }),
    });

    const responseText = await response.text();

    if (!response.ok) {
      console.error('OpenAI API Error:', responseText);
      return res.status(response.status).json({ error: `OpenAI error: ${responseText}` });
    }

    const data = responseText ? JSON.parse(responseText) : {};
    const text = data.choices?.[0]?.message?.content || '';

    if (!text) {
      return res.status(500).json({ error: 'No text content in OpenAI response' });
    }

    res.json({ text });
  } catch (err) {
    console.error('OpenAI proxy error:', err.message);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * Proxy для Claude
 */
app.post('/api/claude', async (req, res) => {
  try {
    const { prompt, apiKey, model = 'claude-3-haiku-20240307', temperature = 0.7, maxTokens = 3000 } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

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
        temperature,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    const responseText = await response.text();

    if (!response.ok) {
      console.error('Claude API Error:', responseText);
      return res.status(response.status).json({ error: `Claude error: ${responseText}` });
    }

    const data = responseText ? JSON.parse(responseText) : {};
    const text = data.content?.[0]?.text || '';

    if (!text) {
      return res.status(500).json({ error: 'No text content in Claude response' });
    }

    res.json({ text });
  } catch (err) {
    console.error('Claude proxy error:', err.message);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

/**
 * API для создания практических отчетов с Gemini
 */
app.post('/api/practical-report', async (req, res) => {
  try {
    const { prompt, apiKey, temperature = 0.7, maxTokens = 8000 } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    console.log('\n=== PRACTICAL REPORT GENERATION ===');
    console.log('Generating report using Gemini...');

    const models = [
      { name: 'gemini-2.0-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', format: 'content' },
      { name: 'gemini-1.5-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent', format: 'content' },
      { name: 'gemini-1.5-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent', format: 'content' },
    ];

    let lastError = null;

    for (const model of models) {
      console.log(`📝 Trying model: ${model.name}...`);

      try {
        const body = JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: Math.min(maxTokens, 8000),
            temperature: Math.min(temperature, 1),
          },
        });

        const response = await fetch(`${model.url}?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        });

        const responseText = await response.text();

        if (response.ok) {
          try {
            const data = JSON.parse(responseText);
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

            if (text) {
              console.log(`✅ SUCCESS with ${model.name}! Report length: ${text.length} chars`);
              return res.json({ text, model: model.name, success: true });
            } else {
              lastError = `Model ${model.name} returned empty response`;
              continue;
            }
          } catch (parseErr) {
            lastError = parseErr.message;
            continue;
          }
        } else {
          lastError = `${model.name}: ${response.status}`;
        }
      } catch (err) {
        lastError = err.message;
      }
    }

    console.log('❌ All models failed for report generation');
    return res.status(500).json({
      error: `Unable to generate report. Last error: ${lastError}`,
      success: false,
    });

  } catch (err) {
    console.error('❌ Report generation error:', err.message);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * API для пошагового создания глав
 */
app.post('/api/generate-chapter', async (req, res) => {
  try {
    const { prompt, apiKey, chapterIndex, totalChapters, temperature = 0.7 } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    console.log(`\n=== CHAPTER GENERATION (${chapterIndex}/${totalChapters}) ===`);

    const models = [
      { name: 'gemini-2.0-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent' },
      { name: 'gemini-1.5-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent' },
    ];

    for (const model of models) {
      try {
        const response = await fetch(`${model.url}?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 6000,
              temperature: Math.min(temperature, 1),
            },
          }),
        });

        const responseText = await response.text();
        if (response.ok) {
          const data = JSON.parse(responseText);
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (text) {
            console.log(`✅ Chapter ${chapterIndex} generated with ${model.name}`);
            return res.json({ text, chapterIndex, totalChapters, model: model.name });
          }
        }
      } catch (err) {
        console.error(`Failed with ${model.name}:`, err.message);
      }
    }

    res.status(500).json({ error: 'Unable to generate chapter' });
  } catch (err) {
    console.error('Chapter generation error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * API для поиска изображений через Unsplash
 */
app.post('/api/search-images', async (req, res) => {
  try {
    const { query, count = 5 } = req.body;

    if (!query) {
      return res.status(400).json({ error: 'Search query required' });
    }

    const unsplashKey = process.env.UNSPLASH_KEY || 'demo';
    console.log(`🖼️  Searching Unsplash for: "${query}" (count: ${count})`);

    // Using Unsplash Access Key for better reliability
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${Math.min(count, 30)}&client_id=${unsplashKey}`
    );

    const data = await response.json();

    if (!response.ok) {
      // Fallback to demo images if API fails
      console.log('⚠️  Unsplash API unavailable, using placeholder images');
      return res.json({
        results: [
          { id: '1', url: `https://via.placeholder.com/600x400?text=${encodeURIComponent(query)}`, alt: query },
          { id: '2', url: `https://via.placeholder.com/600x400?text=${encodeURIComponent(query)}+2`, alt: query },
        ],
        fallback: true,
      });
    }

    const images = data.results?.map((img) => ({
      id: img.id,
      url: img.urls.regular,
      alt: img.alt_description || query,
      photographer: img.user?.name || 'Unknown',
    })) || [];

    res.json({ results: images, fallback: false });
  } catch (err) {
    console.error('Image search error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * API для проверки качества текста
 */
app.post('/api/quality-check', async (req, res) => {
  try {
    const { text, apiKey, temperature = 0.5 } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!text || text.length < 100) {
      return res.status(400).json({ error: 'Text is too short for quality analysis' });
    }

    console.log(`\n=== TEXT QUALITY CHECK (${text.length} chars) ===`);

    const prompt = `Проанализируй качество этого академического текста на русском языке. 
Укажи:
1. Оценка качества (0-100)
2. Основные проблемы
3. Уровень академичности (0-100)
4. Рекомендации по улучшению

Текст:
${text.substring(0, 3000)}

Ответ в формате JSON: {"score": число, "issues": [строки], "academicLevel": число, "recommendations": [строки]}`;

    const models = [
      { name: 'gemini-2.0-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent' },
      { name: 'gemini-1.5-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent' },
    ];

    for (const model of models) {
      try {
        const response = await fetch(`${model.url}?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 2000,
              temperature: Math.min(temperature, 1),
            },
          }),
        });

        const responseText = await response.text();
        if (response.ok) {
          const data = JSON.parse(responseText);
          const analysisText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          
          try {
            const analysis = JSON.parse(analysisText);
            console.log(`✅ Quality check completed with ${model.name}: score ${analysis.score}`);
            return res.json(analysis);
          } catch {
            // Return raw analysis if JSON parsing fails
            return res.json({ analysis: analysisText, model: model.name });
          }
        }
      } catch (err) {
        console.error(`Quality check failed with ${model.name}:`, err.message);
      }
    }

    res.status(500).json({ error: 'Unable to check text quality' });
  } catch (err) {
    console.error('Quality check error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * API для улучшения текста
 */
app.post('/api/improve-text', async (req, res) => {
  try {
    const { text, apiKey, improvements = ['grammar', 'style', 'clarity'], temperature = 0.6 } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key required' });
    }

    if (!text) {
      return res.status(400).json({ error: 'Text required' });
    }

    console.log(`\n=== TEXT IMPROVEMENT (${improvements.join(', ')}) ===`);

    const prompt = `Улучши этот академический текст на русском языке.
Сосредоточься на: ${improvements.join(', ')}

Требования:
- Сохрани исходный смысл и длину текста
- Используй академический стиль
- Исправь грамматические ошибки
- Улучши ясность и читаемость

Исходный текст:
${text.substring(0, 4000)}

Верни ТОЛЬКО улучшенный текст без пояснений.`;

    const models = [
      { name: 'gemini-2.0-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent' },
      { name: 'gemini-1.5-pro', url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent' },
    ];

    for (const model of models) {
      try {
        const response = await fetch(`${model.url}?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 6000,
              temperature: Math.min(temperature, 1),
            },
          }),
        });

        const responseText = await response.text();
        if (response.ok) {
          const data = JSON.parse(responseText);
          const improvedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (improvedText) {
            console.log(`✅ Text improved with ${model.name} (${improvedText.length} chars)`);
            return res.json({ text: improvedText, model: model.name });
          }
        }
      } catch (err) {
        console.error(`Text improvement failed with ${model.name}:`, err.message);
      }
    }

    res.status(500).json({ error: 'Unable to improve text' });
  } catch (err) {
    console.error('Text improvement error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n✅ Server running on http://localhost:${PORT}`);
  console.log(`📁 Serving frontend from /dist`);
  console.log(`🔗 API endpoints:`);
  console.log(`   - POST /api/gemini (for coursework)`);
  console.log(`   - POST /api/practical-report (for practical reports)`);
  console.log(`   - POST /api/generate-chapter (step-by-step generation)`);
  console.log(`   - POST /api/search-images (Unsplash image search)`);
  console.log(`   - POST /api/quality-check (text quality analysis)`);
  console.log(`   - POST /api/improve-text (AI text improvement)`);
  console.log(`   - POST /api/openai`);
  console.log(`   - POST /api/claude`);
  console.log(`   - GET /api/health\n`);
});
