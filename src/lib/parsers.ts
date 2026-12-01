import { Question } from './dataLoader';

interface ParsedMarkdownQuestion {
  id: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  source: string;
  created_at: string;
}

function normalizeDifficulty(val: unknown): 'easy' | 'medium' | 'hard' {
  const lower = typeof val === 'string' ? val.trim().toLowerCase() : '';
  if (lower === 'easy' || lower === 'hard') return lower;
  return 'medium';
}

/**
 * Parses questions from a Markdown string (supporting multi-line stems, options, and explanations).
 */
export function parseQuestionsFromMarkdown(
  text: string,
  defaultTopic: string = 'General',
  defaultSource: string = 'GitHub',
): Question[] {
  const questions: Question[] = [];
  const entries = text.split(/\n---+\n|^---+\n|\n---+$/m).filter(Boolean);

  entries.forEach((entry, idx) => {
    const lines = entry.trim().split('\n');
    const q: ParsedMarkdownQuestion = {
      id: `q_parsed_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
      question: '',
      options: [],
      answer: '',
      explanation: '',
      topic: defaultTopic,
      difficulty: 'medium',
      source: defaultSource,
      created_at: new Date().toISOString(),
    };

    let answerRaw = '';
    let activeField: 'question' | 'option' | 'explanation' | null = null;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (activeField === 'question' && q.question) q.question += '\n';
        if (activeField === 'explanation' && q.explanation) q.explanation += '\n';
        continue;
      }

      if (trimmed.startsWith('### Topic:')) {
        q.topic = trimmed.replace('### Topic:', '').trim() || defaultTopic;
        activeField = null;
      } else if (trimmed.startsWith('**Difficulty:')) {
        const diffText = trimmed
          .replace('**Difficulty:', '')
          .replace(/\*/g, '')
          .replace('Difficulty:', '')
          .trim();
        q.difficulty = normalizeDifficulty(diffText);
        activeField = null;
      } else if (trimmed.startsWith('**Question:**')) {
        q.question = trimmed.replace('**Question:**', '').trim();
        activeField = 'question';
      } else if (/^[A-Da-d][).]/.test(trimmed)) {
        q.options.push(trimmed.replace(/^[A-Da-d][).]\s*/, '').trim());
        activeField = 'option';
      } else if (trimmed.startsWith('**Answer:**')) {
        answerRaw = trimmed.replace('**Answer:**', '').trim();
        activeField = null;
      } else if (trimmed.startsWith('**Explanation:**')) {
        q.explanation = trimmed.replace('**Explanation:**', '').trim();
        activeField = 'explanation';
      } else if (activeField === 'question') {
        q.question = q.question ? `${q.question}\n${trimmed}` : trimmed;
      } else if (activeField === 'option' && q.options.length > 0) {
        q.options[q.options.length - 1] += ` ${trimmed}`;
      } else if (activeField === 'explanation') {
        q.explanation = q.explanation ? `${q.explanation}\n${trimmed}` : trimmed;
      }
    }

    if (answerRaw) {
      const letterMatch = answerRaw.match(/^([A-Da-d])(?:[).]|\s*$)/);
      if (letterMatch) {
        const optIdx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
        q.answer = q.options[optIdx] || '';
      } else {
        const exact = q.options.find(o => o.trim() === answerRaw);
        q.answer = exact || answerRaw;
      }
    }

    q.question = q.question.trim();
    q.explanation = q.explanation.trim() || 'Imported content.';

    if (q.question && q.options.length >= 2 && q.answer) {
      questions.push(q);
    }
  });

  return questions;
}

/**
 * Parses questions from a JSON string.
 */
export function parseQuestionsFromJson(
  text: string,
  defaultSource: string = 'past_exam',
  defaultTopic: string = 'General',
): Question[] {
  try {
    const parsed: unknown = JSON.parse(text);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).questions)
        ? ((parsed as Record<string, unknown>).questions as unknown[])
        : null;

    if (!list) return [];

    return list
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const options = Array.isArray(item.options) ? item.options.map(String) : [];
        return {
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `q_json_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
          question: typeof item.question === 'string' ? item.question : '',
          options,
          answer: typeof item.answer === 'string' ? item.answer : '',
          explanation:
            typeof item.explanation === 'string' && item.explanation.trim()
              ? item.explanation
              : 'Imported JSON content.',
          topic:
            typeof item.topic === 'string' && item.topic.trim()
              ? item.topic.trim()
              : defaultTopic,
          difficulty: normalizeDifficulty(item.difficulty),
          source:
            typeof item.source === 'string' && item.source.trim()
              ? item.source.trim()
              : defaultSource,
          major: typeof item.major === 'string' ? item.major : undefined,
          sub_type: typeof item.sub_type === 'string' ? item.sub_type : undefined,
          year:
            typeof item.year === 'string' || typeof item.year === 'number'
              ? item.year
              : undefined,
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
          created_at:
            typeof item.created_at === 'string' ? item.created_at : new Date().toISOString(),
        } satisfies Question;
      })
      .filter(q => q.question.length > 0 && q.options.length >= 2 && q.answer.length > 0);
  } catch (e) {
    console.error('Failed to parse questions from JSON:', e);
    return [];
  }
}
