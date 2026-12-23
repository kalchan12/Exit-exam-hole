import * as fs from 'fs';
import * as path from 'path';

interface RawArchiveQuestion {
  id: string;
  question: string;
  options: string[];
  answer: string;
  explanation?: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard' | string;
  source?: string;
  major?: string;
  sub_type?: string;
  year?: string | number;
  imageUrl?: string;
  note?: string;
}

interface ArchiveSourceSpec {
  relativePath: string;
  source: string;
  year: string;
  idPrefix?: string;
}

const ARCHIVE_SPECS: ArchiveSourceSpec[] = [
  {
    relativePath: 'Exit Exam 2015/Exit Exam 2015.json',
    source: 'Exit Exam 2015',
    year: '2015',
  },
  {
    relativePath: 'Exit Exam 2016(jan)/Exit_exam_2016(Jan).json',
    source: 'Exit Exam 2016 (Jan)',
    year: '2016 (Jan)',
  },
  {
    relativePath: 'Exit Exam 2017/Exit Exam 2017.json',
    source: 'Exit Exam 2017',
    year: '2017',
  },
  {
    relativePath: 'Exit Exam 2017(jan)/Exit_exam_2017(Jan).json',
    source: 'Exit Exam 2017 (Jan)',
    year: '2017 (Jan)',
    idPrefix: 'exit-2017-jan-',
  },
  {
    relativePath: 'Exit Exam 2018 (mid semester)/Exit_Exam_2018_mid_semester fixed.json',
    source: 'Exit Exam 2018 (mid semester)',
    year: '2018',
  },
];

const DEFAULT_COURSES = [
  'Fundamentals of Programming',
  'Data Structures & Algorithms',
  'Object Oriented Programming',
  'Database Systems',
  'Fundamentals of Software Engineering',
  'Microcomputer & Interfacing',
  'Operating Systems',
  'Digital Logic Design',
  'Computer Architecture & Organization',
  'Data Communication and Computer Networks',
  'Computer Systems Security',
  'Distributed Systems',
  'Compiler Design',
  'Introduction to Artificial Intelligence',
];

function looseNormalize(text: string): string {
  return text
    .trim()
    .replace(/^[A-Da-d][).]\s*/, '')
    .replace(/[\s.,;:()]+/g, '')
    .toLowerCase();
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

function resolveMatchingOption(answer: string, options: string[]): string {
  if (options.includes(answer)) return answer;

  const trimmed = answer.trim();
  const exactTrim = options.find(opt => opt.trim() === trimmed);
  if (exactTrim) return exactTrim;

  const normAnswer = looseNormalize(trimmed);
  const byNorm = options.find(opt => looseNormalize(opt) === normAnswer);
  if (byNorm) return byNorm;

  const letterMatch = trimmed.match(/^([A-Da-d])[).]\s*/);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) {
      return options[idx];
    }
  }

  let bestOpt = '';
  let bestScore = 0;
  for (const opt of options) {
    const normOpt = looseNormalize(opt);
    const maxLen = Math.max(normAnswer.length, normOpt.length);
    if (maxLen === 0) continue;
    const score = 1 - editDistance(normAnswer, normOpt) / maxLen;
    if (score > bestScore) {
      bestScore = score;
      bestOpt = opt;
    }
  }
  if (bestScore >= 0.85 && bestOpt) {
    return bestOpt;
  }

  throw new Error(`Unable to match answer "${answer}" to options: ${JSON.stringify(options)}`);
}

function inferTopic(question: string, explanation: string): string {
  const haystack = `${question} ${explanation}`.toLowerCase();
  if (/\b(deadlock|semaphore|paging|virtual memory|scheduling|mutex|thread|process|kernel|os)\b/.test(haystack)) {
    return 'Operating Systems';
  }
  if (/\b(sql|normalization|acid|bcnf|3nf|transaction|relational|foreign key|primary key|er diagram|dbms)\b/.test(haystack)) {
    return 'Database';
  }
  if (/\b(tcp|udp|ip|osi|subnet|routing|http|dns|dhcp|mac address|arp|switch|router|vlan|firewall)\b/.test(haystack)) {
    return 'Networking';
  }
  if (/\b(big-o|complexity|dijkstra|kruskal|greedy|dynamic programming|binary search|quicksort|mergesort|bfs|dfs|asymptotic)\b/.test(haystack)) {
    return 'Algorithms';
  }
  if (/\b(linked list|binary tree|avl|stack|queue|heap|hash table|graph|bst|traversal)\b/.test(haystack)) {
    return 'Data Structures';
  }
  if (/\b(lexical|parser|syntax|ast|grammar|cfg|turing|automata|dfa|nfa|compiler|token)\b/.test(haystack)) {
    return 'Compiler Design';
  }
  if (/\b(uml|agile|scrum|waterfall|testing|srs|cohesion|coupling|sdlc|software engineering|use case)\b/.test(haystack)) {
    return 'Software Engineering';
  }
  if (/\b(cipher|rsa|aes|des|encryption|hash|authentication|xss|sql injection|digital signature|public key|security)\b/.test(haystack)) {
    return 'Security';
  }
  if (/\b(heuristic|a\*|minimax|alpha-beta|neural|bayesian|machine learning|prolog|first-order logic|agent|artificial intelligence)\b/.test(haystack)) {
    return 'Artificial Intelligence';
  }
  if (/\b(nand|nor|xor|flip-flop|karnaugh|boolean|multiplexer|logic gate|adder)\b/.test(haystack)) {
    return 'Digital Logic';
  }
  if (/\b(cache|pipeline|risc|cisc|alu|register|interrupt|bus|assembly|microprocessor|instruction cycle)\b/.test(haystack)) {
    return 'Computer Architecture';
  }
  if (/\b(html|css|javascript|dom|rest|api|http|cookie|session|web)\b/.test(haystack)) {
    return 'Web Development';
  }
  if (/\b(oop|polymorphism|inheritance|encapsulation|pointer|recursion|class|object|c\+\+|java|function)\b/.test(haystack)) {
    return 'Programming';
  }
  return 'Computer Science and Engineering';
}

function normalizeDifficulty(value: unknown): 'easy' | 'medium' | 'hard' {
  const lower = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (lower === 'easy' || lower === 'hard') return lower;
  return 'medium';
}

function main(): void {
  const rootDir = process.cwd();
  const archiveRoot = path.join(rootDir, 'Exit exam Questions');
  const publicDataDir = path.join(rootDir, 'public', 'data');
  fs.mkdirSync(publicDataDir, { recursive: true });

  const allQuestions: RawArchiveQuestion[] = [];
  const seenIds = new Set<string>();

  for (const spec of ARCHIVE_SPECS) {
    const filePath = path.join(archiveRoot, spec.relativePath);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing archive file: ${filePath}`);
    }

    const rawList: RawArchiveQuestion[] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const cleanedList: RawArchiveQuestion[] = rawList.map((raw, idx) => {
      let id = (raw.id || `${spec.source.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-q${idx + 1}`).trim();
      if (spec.idPrefix && id.startsWith('exit-2017-q')) {
        id = id.replace(/^exit-2017-/, spec.idPrefix);
      }

      if (seenIds.has(id)) {
        throw new Error(`Duplicate question ID detected: ${id}`);
      }
      seenIds.add(id);

      const options = raw.options.map(o => String(o));
      const answer = resolveMatchingOption(raw.answer, options);
      const explanation = (raw.explanation || '').trim();
      const topic = raw.topic?.trim() || inferTopic(raw.question, explanation);
      const difficulty = normalizeDifficulty(raw.difficulty);
      const imageUrl = raw.imageUrl
        ? raw.imageUrl.startsWith('/')
          ? raw.imageUrl
          : `/${raw.imageUrl}`
        : undefined;

      const cleaned: RawArchiveQuestion = {
        id,
        question: raw.question,
        options,
        answer,
        explanation,
        topic,
        difficulty,
        source: spec.source,
        major: 'Computer Science and Engineering',
        sub_type: 'past_exam',
        year: spec.year,
      };
      if (imageUrl) cleaned.imageUrl = imageUrl;
      if (raw.note) cleaned.note = raw.note;
      return cleaned;
    });

    // Write repaired archive back so Exit exam Questions/ stays clean too
    fs.writeFileSync(filePath, JSON.stringify(cleanedList, null, 2) + '\n', 'utf8');
    allQuestions.push(...cleanedList);
  }

  fs.writeFileSync(
    path.join(publicDataDir, 'questions.json'),
    JSON.stringify(allQuestions, null, 2) + '\n',
    'utf8',
  );

  // Build courses.json from DEFAULT_COURSES + any topics in notes.json / bytes.json
  const courseSet = new Set<string>(DEFAULT_COURSES);
  for (const dataFile of ['notes.json', 'bytes.json']) {
    const p = path.join(publicDataDir, dataFile);
    if (fs.existsSync(p)) {
      const items = JSON.parse(fs.readFileSync(p, 'utf8')) as Array<{ topic?: string; course?: string }>;
      for (const item of items) {
        if (item.topic) courseSet.add(item.topic);
        if (item.course) courseSet.add(item.course);
      }
    }
  }
  const sortedCourses = Array.from(courseSet).sort();
  fs.writeFileSync(
    path.join(publicDataDir, 'courses.json'),
    JSON.stringify(sortedCourses, null, 2) + '\n',
    'utf8',
  );

  console.log(
    `Built static data: ${allQuestions.length} questions, ${sortedCourses.length} courses.`,
  );
}

main();
