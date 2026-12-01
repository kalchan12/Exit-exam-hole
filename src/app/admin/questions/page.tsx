'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useAuth } from '@/components/AuthProvider';
import { canManageQuestions } from '@/lib/rbac';
import { getQuestions, invalidateQuestionsCache, type Question } from '@/lib/dataLoader';
import {
  saveQuestionToSupabase,
  saveQuestionsBatchToSupabase,
  updateQuestionInSupabase,
  deleteQuestionFromSupabase,
} from '@/lib/supabaseLoader';
import { parseQuestionsFromJson, parseQuestionsFromMarkdown } from '@/lib/parsers';
import { fetchGitHubQuestions } from '@/lib/githubFetcher';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import SelectionCard from '@/components/admin/SelectionCard';
import MajorSelect, { type AdminMajor } from '@/components/admin/MajorSelect';
import InputGroup from '@/components/admin/InputGroup';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import { AlertCircle, CheckCircle, Pencil, Trash2 } from 'lucide-react';

type Tab = 'add' | 'list';
type SubType = 'practice' | 'past_exam' | 'model_exam' | null;
type Method = 'single' | 'bulk' | 'github' | null;

export default function AdminQuestionsPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [tab, setTab] = useState<Tab>('add');

  const [step, setStep] = useState(1);
  const [subType, setSubType] = useState<SubType>(null);
  const [method, setMethod] = useState<Method>(null);

  const [major, setMajor] = useState<AdminMajor>('Both');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');

  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState(['', '', '', '']);
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);

  const [manualContent, setManualContent] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [fetchedData, setFetchedData] = useState<Question[] | null>(null);

  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSource, setFilterSource] = useState('all');

  const loadQuestions = useCallback(async () => {
    invalidateQuestionsCache();
    const qs = await getQuestions();
    setQuestions(qs);
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!canManageQuestions(profile ?? user)) {
      router.replace('/dashboard');
      return;
    }
    loadQuestions();
  }, [user, profile, authLoading, profileLoading, router, loadQuestions]);

  const resetFlow = (force = false) => {
    if (force || !editingQuestion) {
      setStep(1);
      setSubType(null);
      setMethod(null);
    }
    setError('');
    setSuccess('');
    setFetchedData(null);
    setManualContent('');
    setGithubUrl('');
    setQuestionText('');
    setOptions(['', '', '', '']);
    setCorrectAnswer(0);
    setExplanation('');
    setTitle('');
    setYear('');
    setTopic('');
    setMajor('Both');
    setDifficulty('medium');
    setEditingQuestion(null);
    setShowPreview(false);
    setIsFetching(false);
  };

  const handleEdit = (q: Question) => {
    setEditingQuestion(q);
    setQuestionText(q.question);
    setOptions(
      q.options.length >= 4
        ? q.options.slice(0, 4)
        : [...q.options, ...Array(4 - q.options.length).fill('')],
    );
    const ansIdx = q.options.indexOf(q.answer);
    setCorrectAnswer(ansIdx >= 0 ? ansIdx : 0);
    setExplanation(q.explanation || '');
    setTopic(q.topic);
    setDifficulty(q.difficulty || 'medium');
    setTitle(q.source || 'Manual');
    setYear(q.year !== undefined ? String(q.year) : '');
    setMajor((q.major as AdminMajor) || 'Both');

    const detectedSubType: SubType =
      q.sub_type === 'past_exam' || q.sub_type === 'model_exam' ? q.sub_type : 'practice';
    setSubType(detectedSubType);
    setMethod('single');
    setStep(3);
    setTab('add');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this question permanently?')) return;
    const ok = await deleteQuestionFromSupabase(id);
    if (ok) {
      setSuccess('Question deleted from Supabase.');
      await loadQuestions();
      setTimeout(() => setSuccess(''), 2500);
    } else {
      setError('Failed to delete question from Supabase (check connection/permissions).');
    }
  };

  const handleGitHubFetch = async () => {
    if (!githubUrl.trim() || !title.trim()) {
      setError('Please provide a GitHub URL and Source/Title.');
      return;
    }
    setIsFetching(true);
    setError('');
    try {
      const parsed = await fetchGitHubQuestions(githubUrl, title.trim(), true);
      if (parsed.length === 0) {
        throw new Error('No valid questions found at that URL.');
      }
      setFetchedData(parsed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch or parse from GitHub.');
    } finally {
      setIsFetching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsFetching(true);

    try {
      let itemsToSave: Question[] = [];

      if (method === 'github') {
        if (!fetchedData || fetchedData.length === 0) {
          throw new Error('Please fetch content first.');
        }
        itemsToSave = fetchedData;
      } else if (method === 'bulk') {
        if (manualContent.trim().startsWith('[') || manualContent.includes('---')) {
          itemsToSave = manualContent.trim().startsWith('[')
            ? parseQuestionsFromJson(manualContent, title.trim())
            : parseQuestionsFromMarkdown(manualContent, topic.trim() || 'General', title.trim());
          if (itemsToSave.length === 0) {
            throw new Error('No valid questions could be parsed from input.');
          }
        } else {
          throw new Error('Please use the Bulk format (JSON array or Markdown split by ---).');
        }
      } else {
        if (
          !questionText.trim() ||
          options.some(o => !o.trim()) ||
          !topic.trim() ||
          !title.trim()
        ) {
          throw new Error('Please fill all required single question fields.');
        }
        const id =
          editingQuestion?.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        itemsToSave = [
          {
            id,
            question: questionText.trim(),
            options: options.map(o => o.trim()),
            answer: options[correctAnswer].trim(),
            explanation: explanation.trim(),
            topic: topic.trim(),
            difficulty,
            source: title.trim(),
          },
        ];
      }

      const enriched: Question[] = itemsToSave.map(item => ({
        ...item,
        source: title.trim() || item.source,
        major,
        sub_type: subType || 'practice',
        year: subType === 'past_exam' || subType === 'model_exam' ? year.trim() || undefined : undefined,
      }));

      let successCount = 0;
      let errorCount = 0;

      if (editingQuestion && method === 'single') {
        const ok = await updateQuestionInSupabase(enriched[0].id, enriched[0]);
        if (ok) successCount = 1;
        else errorCount = 1;
      } else if (enriched.length === 1) {
        const ok = await saveQuestionToSupabase(enriched[0]);
        if (ok) successCount = 1;
        else errorCount = 1;
      } else {
        const batchResult = await saveQuestionsBatchToSupabase(enriched);
        successCount = batchResult.imported;
        errorCount = batchResult.failed;
      }

      if (successCount === 0 && errorCount > 0) {
        throw new Error('Failed to save questions to Supabase (check connection or RLS).');
      }

      setSuccess(
        `Saved ${successCount} question${successCount === 1 ? '' : 's'}${
          errorCount > 0 ? ` (${errorCount} failed)` : ''
        }.`,
      );
      setTimeout(async () => {
        await loadQuestions();
        resetFlow(true);
        setTab('list');
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save data.');
    } finally {
      setIsFetching(false);
    }
  };

  const sources = Array.from(new Set(questions.map(q => q.source))).sort();
  const filtered = questions.filter(q => {
    if (filterSource !== 'all' && q.source !== filterSource) return false;
    if (searchQuery) {
      const sq = searchQuery.toLowerCase();
      return (
        q.question.toLowerCase().includes(sq) ||
        q.topic.toLowerCase().includes(sq) ||
        q.id.toLowerCase().includes(sq)
      );
    }
    return true;
  });

  if (authLoading || profileLoading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6 py-4 pb-20">
      <AdminPageHeader
        title="Question"
        accent="Manager"
        subtitle={
          tab === 'add'
            ? step === 1
              ? 'Step 1: Exam Type'
              : step === 2
                ? 'Step 2: Upload Method'
                : editingQuestion
                  ? 'Editing Existing Question'
                  : 'Step 3: Content & Publishing'
            : `${questions.length} questions loaded`
        }
        tabs={[
          { id: 'add', label: editingQuestion ? 'Editing Question' : 'Add Content' },
          { id: 'list', label: `Manage Bank (${questions.length})` },
        ]}
        activeTab={tab}
        onTabChange={t => {
          if (t === 'add' && tab !== 'add') resetFlow(true);
          setTab(t as Tab);
        }}
        actions={
          tab === 'add' && step > 1 ? (
            <button type="button" onClick={() => resetFlow(true)} className="btn-secondary text-label-xs">
              ← {editingQuestion ? 'Cancel Edit' : 'Restart Flow'}
            </button>
          ) : undefined
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-error-container border border-error/30 text-on-error-container text-label-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-xl bg-secondary-container/40 border border-secondary/30 text-secondary text-label-sm flex items-center gap-2.5">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {tab === 'add' && (
        <div className="space-y-6">
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectionCard
                title="Practice"
                desc="Common resource questions."
                icon="🧩"
                onClick={() => {
                  setSubType('practice');
                  setStep(2);
                }}
              />
              <SelectionCard
                title="Past Exam"
                desc="From previous exit exams."
                icon="🎓"
                onClick={() => {
                  setSubType('past_exam');
                  setStep(2);
                }}
              />
              <SelectionCard
                title="Model Exam"
                desc="Curated prep questions."
                icon="🏆"
                onClick={() => {
                  setSubType('model_exam');
                  setStep(2);
                }}
              />
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectionCard
                title="Single Question"
                desc="Create or edit manually."
                icon="✏️"
                onClick={() => {
                  setMethod('single');
                  setStep(3);
                }}
              />
              <SelectionCard
                title="Bulk Manual"
                desc="Paste JSON or Markdown."
                icon="✍️"
                onClick={() => {
                  setMethod('bulk');
                  setStep(3);
                }}
              />
              <SelectionCard
                title="GitHub Bulk"
                desc="Sync array from GitHub URL."
                icon="🐱"
                onClick={() => {
                  setMethod('github');
                  setStep(3);
                }}
              />
            </div>
          )}

          {step === 3 && (
            <div className="card p-6 sm:p-8">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <MajorSelect value={major} onChange={setMajor} />
                  <InputGroup
                    label={method === 'single' ? 'Source / Exam Name' : 'Bulk Source / Exam Name'}
                    value={title}
                    onChange={setTitle}
                    placeholder="E.g. Exit Exam 2017"
                    required
                  />
                  {(subType === 'past_exam' || subType === 'model_exam') && (
                    <InputGroup
                      label="Exam Year"
                      value={year}
                      onChange={setYear}
                      placeholder="2017"
                      required={false}
                    />
                  )}
                </div>

                {method === 'single' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <InputGroup
                        label="Topic"
                        value={topic}
                        onChange={setTopic}
                        placeholder="E.g. Algorithms"
                        required
                      />
                      <div>
                        <label className="label-text" htmlFor="q-diff">
                          Difficulty
                        </label>
                        <select
                          id="q-diff"
                          value={difficulty}
                          onChange={e =>
                            setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                          }
                          className="input-field"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label htmlFor="question-content" className="label-text mb-0">
                          Question Content (Markdown)
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPreview(!showPreview)}
                          className="text-label-xs font-bold text-primary hover:underline"
                        >
                          {showPreview ? 'Edit' : 'Preview'}
                        </button>
                      </div>
                      {showPreview ? (
                        <div className="prose prose-sm max-w-none p-5 rounded-xl bg-surface-container border border-outline-variant min-h-[120px]">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {questionText || '*No content*'}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <textarea
                          id="question-content"
                          value={questionText}
                          onChange={e => setQuestionText(e.target.value)}
                          className="input-field min-h-[120px] py-3 font-mono text-label-sm resize-y"
                          placeholder="What is the time complexity of binary search?"
                          required
                        />
                      )}
                    </div>

                    <div className="space-y-3">
                      <label className="label-text">Options (4 choices)</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {options.map((opt, i) => (
                          <div key={i} className="flex flex-col gap-1.5">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name="correctAnswer"
                                checked={correctAnswer === i}
                                onChange={() => setCorrectAnswer(i)}
                                className="w-4 h-4 accent-primary cursor-pointer"
                              />
                              <span
                                className={`text-label-xs font-bold ${
                                  correctAnswer === i ? 'text-secondary' : 'text-on-surface-variant'
                                }`}
                              >
                                {correctAnswer === i
                                  ? 'Correct Choice'
                                  : `Option ${String.fromCharCode(65 + i)}`}
                              </span>
                            </label>
                            <input
                              type="text"
                              value={opt}
                              onChange={e => {
                                const newOpts = [...options];
                                newOpts[i] = e.target.value;
                                setOptions(newOpts);
                              }}
                              className={`input-field ${
                                correctAnswer === i ? 'border-secondary' : ''
                              }`}
                              placeholder={`Enter option ${String.fromCharCode(65 + i)}`}
                              aria-label={`Option ${String.fromCharCode(65 + i)}`}
                              required
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="explanation" className="label-text">
                        Explanation (Markdown)
                      </label>
                      <textarea
                        id="explanation"
                        value={explanation}
                        onChange={e => setExplanation(e.target.value)}
                        className="input-field min-h-[96px] py-3 font-mono text-label-sm resize-y"
                        placeholder="Optional explanation for the answer..."
                      />
                    </div>
                  </div>
                )}

                {method === 'bulk' && (
                  <div className="space-y-3">
                    <label htmlFor="bulk-content" className="label-text">
                      JSON Array or Markdown Questions (split by ---)
                    </label>
                    <textarea
                      id="bulk-content"
                      value={manualContent}
                      onChange={e => setManualContent(e.target.value)}
                      className="input-field min-h-[280px] py-3 font-mono text-label-sm resize-y"
                      placeholder="Paste JSON array or bulk markdown questions separated by ---"
                      required
                    />
                  </div>
                )}

                {method === 'github' && (
                  <div className="space-y-4 border-t border-outline-variant pt-6">
                    <div className="flex flex-col sm:flex-row gap-4 items-end">
                      <InputGroup
                        label="GitHub URL"
                        value={githubUrl}
                        onChange={setGithubUrl}
                        placeholder="https://raw.githubusercontent.com/.../questions.json"
                        required
                      />
                      <button
                        type="button"
                        onClick={handleGitHubFetch}
                        disabled={isFetching}
                        className="btn-secondary shrink-0"
                      >
                        {isFetching ? 'Fetching...' : 'Fetch & Parse'}
                      </button>
                    </div>
                    {fetchedData && (
                      <div className="p-5 rounded-xl bg-surface-container border border-outline-variant space-y-3">
                        <h4 className="text-primary font-bold text-label-xs uppercase tracking-wider">
                          Preview ({fetchedData.length} items parsed)
                        </h4>
                        <div className="max-h-60 overflow-y-auto text-label-xs text-on-surface-variant space-y-2">
                          {fetchedData.map((q, i) => (
                            <div key={i} className="pb-2 border-b border-outline-variant truncate">
                              • [{q.topic}] {q.question?.substring(0, 90)}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isFetching || (method === 'github' && !fetchedData)}
                  className="btn-primary w-full py-3.5 disabled:opacity-50"
                >
                  {isFetching
                    ? 'Saving...'
                    : editingQuestion
                      ? 'Update Question'
                      : 'Publish to Database'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'list' && (
        <div className="space-y-4">
          <div className="card p-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-field flex-1"
              placeholder="Search by topic, source, ID, or question..."
              aria-label="Search questions"
            />
            <select
              value={filterSource}
              onChange={e => setFilterSource(e.target.value)}
              className="input-field w-fit min-w-[180px]"
              aria-label="Filter by source"
            >
              <option value="all">Filter: All Sources</option>
              {sources.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {filtered.slice(0, 100).map((q, idx) => (
              <div
                key={q.id}
                className="card p-5 flex flex-col sm:flex-row sm:items-start gap-4 group"
              >
                <span className="text-on-surface-variant font-mono text-label-xs sm:mt-1 shrink-0 w-8 hidden sm:block">
                  {idx + 1}.
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-on-surface text-body-base font-medium leading-relaxed line-clamp-3">
                    {q.question}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <span className="badge-source">{q.topic}</span>
                    <span className="badge bg-surface-container text-on-surface-variant">
                      {q.difficulty}
                    </span>
                    <span className="badge bg-primary-container/40 text-primary">
                      {q.source}
                    </span>
                  </div>
                </div>
                <div className="flex sm:flex-col gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(q)}
                    aria-label={`Edit question ${q.id}`}
                    className="btn-secondary text-label-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(q.id)}
                    aria-label={`Delete question ${q.id}`}
                    className="px-3 py-1.5 rounded-lg bg-error-container/30 text-error hover:bg-error hover:text-on-error text-label-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
            {filtered.length > 100 && (
              <p className="text-center text-label-xs text-on-surface-variant py-2">
                Showing first 100 of {filtered.length} matching questions. Refine your search to narrow down.
              </p>
            )}
            {filtered.length === 0 && (
              <div className="card p-12 text-center text-on-surface-variant">
                No questions found matching criteria.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
