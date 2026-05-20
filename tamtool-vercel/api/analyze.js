function extractJsonObject(text) {
  const cleaned = String(text || '').replace(/```json|```/g, '').trim();
  const firstBrace = cleaned.indexOf('{');
  if (firstBrace === -1) throw new Error('No JSON found in Claude response');

  const jsonStr = cleaned.slice(firstBrace);
  let depth = 0;
  let endIdx = -1;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < jsonStr.length; i++) {
    const char = jsonStr[i];

    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\') {
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (char === '{') depth++;
    if (char === '}') {
      depth--;
      if (depth === 0) {
        endIdx = i;
        break;
      }
    }
  }

  if (endIdx === -1) throw new Error('Malformed JSON returned by Claude');
  return JSON.parse(jsonStr.slice(0, endIdx + 1));
}

function sanitizeAnalysis(data) {
  return {
    keywords: Array.isArray(data.keywords) ? data.keywords.slice(0, 5) : [],
    viewTAM: {
      floor: Number(data.viewTAM?.floor || 0),
      avg: Number(data.viewTAM?.avg || 0),
      ceiling: Number(data.viewTAM?.ceiling || 0)
    },
    trendsTerms: Array.isArray(data.trendsTerms) ? data.trendsTerms.slice(0, 5) : [],
    trendsNote: String(data.trendsNote || ''),
    seasonality: Array.isArray(data.seasonality) ? data.seasonality.slice(0, 12) : [],
    peakMonths: Array.isArray(data.peakMonths) ? data.peakMonths.slice(0, 4) : [],
    seasonalityNote: String(data.seasonalityNote || ''),
    viewSources: data.viewSources || {},
    comps: Array.isArray(data.comps) ? data.comps.slice(0, 6) : [],
    signals: Array.isArray(data.signals) ? data.signals.slice(0, 4) : [],
    tamScore: data.tamScore ?? null,
    verdict: String(data.verdict || '')
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'Missing ANTHROPIC_API_KEY environment variable' });

    const { idea, prompt } = req.body || {};
    const cleanIdea = String(idea || '').trim();
    const cleanPrompt = String(prompt || '').trim();

    if (cleanIdea.length < 8) return res.status(400).json({ error: 'Please enter a more specific video idea.' });
    if (!cleanPrompt.includes('You are TAMtool')) return res.status(400).json({ error: 'Invalid analysis prompt.' });

    const anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
        max_tokens: 4000,
        messages: [
          { role: 'user', content: cleanPrompt + cleanIdea }
        ],
        tools: [
          { type: 'web_search_20250305', name: 'web_search' }
        ]
      })
    });

    const raw = await anthropicResponse.text();
    if (!anthropicResponse.ok) {
      return res.status(anthropicResponse.status).json({
        error: `Claude API error: ${raw.slice(0, 500)}`
      });
    }

    const claudeData = JSON.parse(raw);
    const fullText = (claudeData.content || [])
      .filter(item => item.type === 'text')
      .map(item => item.text)
      .join('\n');

    const parsed = extractJsonObject(fullText);
    return res.status(200).json(sanitizeAnalysis(parsed));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Analysis failed' });
  }
};
