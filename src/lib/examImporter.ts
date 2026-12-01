import * as fs from 'fs';
import * as path from 'path';
import type { Question } from './dataLoader';

interface RawBlock {
  type: string;
  text?: string;
  url?: string;
}

interface RawQuestion {
  questionKey: string;
  sourceId: number;
  question: RawBlock[];
  options: { key: string; blocks: RawBlock[] }[];
  correctAnswers: number[];
  explanation: string;
  selectionMode: string;
  isValid: boolean;
}

interface RawExamFile {
  url: string;
  title: string;
  questions: RawQuestion[];
  count: number;
}

export interface ExamFileInfo {
  department: string;
  year: string;
  filePath: string;
  questionCount: number;
  fileName: string;
}

export interface ScanResult {
  departments: string[];
  totalFiles: number;
  totalQuestions: number;
  files: ExamFileInfo[];
}

function formatDeptName(slug: string): string {
  return slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Resolves a target path inside rootDir and rejects path traversal or symlinks escaping rootDir.
 */
export function resolveConfinedPath(rootDir: string, targetPath: string): string {
  const realRoot = fs.realpathSync(rootDir);
  const resolved = path.resolve(realRoot, targetPath);
  const stat = fs.lstatSync(resolved);
  if (stat.isSymbolicLink()) {
    throw new Error('Symbolic links are not permitted inside exam archives');
  }
  const realTarget = fs.realpathSync(resolved);
  const rootPrefix = realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`;
  if (realTarget !== realRoot && !realTarget.startsWith(rootPrefix)) {
    throw new Error('Access denied: path escapes exam archive root');
  }
  return realTarget;
}

export function parseExamQuestion(
  raw: RawQuestion,
  department: string,
  year: string,
  typeLabel: string,
): Question {
  const questionText = (raw.question || [])
    .filter(b => b.type === 'text' && typeof b.text === 'string')
    .map(b => b.text as string)
    .join('\n');

  const options = (raw.options || []).map(o =>
    (o.blocks || [])
      .filter(b => b.type === 'text' && typeof b.text === 'string')
      .map(b => b.text as string)
      .join('\n'),
  );

  const firstCorrect = raw.correctAnswers?.[0];
  const answer =
    typeof firstCorrect === 'number' && firstCorrect >= 1 && firstCorrect <= options.length
      ? options[firstCorrect - 1]
      : '';

  return {
    id: `exam_${department}_${year}_${raw.questionKey}`,
    question: questionText,
    options,
    answer,
    explanation: raw.explanation || '',
    topic: formatDeptName(department),
    difficulty: 'medium',
    source: `${formatDeptName(department)} ${year}${typeLabel}`,
  };
}

export function loadExamQuestions(fileInfo: ExamFileInfo, rootDir?: string): Question[] {
  const safePath = rootDir ? resolveConfinedPath(rootDir, fileInfo.filePath) : path.resolve(fileInfo.filePath);
  const content: RawExamFile = JSON.parse(fs.readFileSync(safePath, 'utf-8'));
  const dept = fileInfo.department;
  const typeLabel = fileInfo.fileName === 'model.json' ? ' Model' : '';
  return (content.questions || [])
    .filter(q => q.isValid !== false)
    .map(q => parseExamQuestion(q, dept, fileInfo.year, typeLabel));
}
