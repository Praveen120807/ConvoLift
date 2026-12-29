import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { generateQuestionsWithGlm } from '../utils/questionApi';
import { fetchCurrentResume } from '../utils/resumeApi';

const CATEGORIES = ['Introduction', 'Technical', 'Behavioural', 'HR'];
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const DOMAIN_OPTIONS = [
  'Full-Stack Web Development',
  'Frontend Engineering (React)',
  'Backend Engineering (Node.js)',
  'Data Structures & Algorithms',
  'Cloud & DevOps',
  'AI / Machine Learning',
  'General Software Engineering',
];

const DIFFICULTY_TONE = {
  Beginner: 'success',
  Intermediate: 'accent',
  Advanced: 'warning',
};

export function QuestionsPage() {
  const navigate = useNavigate();

  const [category, setCategory] = useState('Technical');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [domain, setDomain] = useState(DOMAIN_OPTIONS[0]);
  const [count, setCount] = useState(4);
  const [jobDescription, setJobDescription] = useState('');
  const [hasSavedResume, setHasSavedResume] = useState(false);
  const [useResume, setUseResume] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [meta, setMeta] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    fetchCurrentResume()
      .then((saved) => {
        if (!active) return;
        const ready = Boolean(saved && saved.status === 'COMPLETED');
        setHasSavedResume(ready);
        if (ready) {
          setUseResume(true);
          if (saved.jobDescription) {
            setJobDescription(saved.jobDescription);
          }
        }
      })
      .catch(() => {
        // Non-blocking: resume personalization is optional
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerate = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setError(null);
    try {
      const result = await generateQuestionsWithGlm({
        category,
        difficulty,
        domain,
        count: Number(count),
        jobDescription,
        useResume: hasSavedResume && useResume,
      });
      setQuestions(result.questions || []);
      setMeta({
        provider: result.provider,
        model: result.model,
        usedResume: result.usedResume,
      });
    } catch (err) {
      setError(
        err?.message || 'Could not generate interview questions. Please retry.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.question);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleStartInterview = (item) => {
    navigate('/record', {
      state: {
        customPrompt: {
          id: item.id,
          category: item.category,
          question: item.question,
          focus: item.focus,
          tip: item.tip,
          durationSeconds: item.durationSeconds || 90,
          followUps: item.followUps || [],
          source: 'glm5.3-flash',
        },
      },
    });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Question Studio"
        title="Interview Question Generator"
        description="Generate tailored interview questions and follow-ups with GLM-5.3 Flash (Sarvam Token Factory). Start any question directly in the Record Studio."
        action={<StatusBadge tone="accent">GLM-5.3 Flash</StatusBadge>}
      />

      <Card padding="lg" className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-3">
            <label
              htmlFor="glm-category"
              className="block text-xs font-medium text-ink"
            >
              Category
            </label>
            <select
              id="glm-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isGenerating}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <label
              htmlFor="glm-difficulty"
              className="block text-xs font-medium text-ink"
            >
              Difficulty
            </label>
            <select
              id="glm-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              disabled={isGenerating}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 lg:col-span-5">
            <label
              htmlFor="glm-domain"
              className="block text-xs font-medium text-ink"
            >
              Technical Domain
            </label>
            <select
              id="glm-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              disabled={isGenerating}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            >
              {DOMAIN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <label
              htmlFor="glm-count"
              className="block text-xs font-medium text-ink"
            >
              Number of questions
            </label>
            <select
              id="glm-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              disabled={isGenerating}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'question' : 'questions'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="glm-jd"
            className="block text-xs font-medium text-ink"
          >
            Target job description (optional)
          </label>
          <textarea
            id="glm-jd"
            rows={4}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste role details or required skills to tailor the generated questions…"
            disabled={isGenerating}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>

        {hasSavedResume && (
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-ink">
            <input
              type="checkbox"
              checked={useResume}
              onChange={(e) => setUseResume(e.target.checked)}
              disabled={isGenerating}
              className="h-4 w-4 rounded border-border accent-accent"
            />
            <span>Personalize questions using my saved resume</span>
          </label>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-xs text-ink"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
              strokeWidth={2}
            />
            <span className="min-w-0 leading-relaxed wrap-anywhere">{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="accent"
            size="lg"
            onClick={handleGenerate}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating questions…
              </>
            ) : questions.length > 0 ? (
              <>
                <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
                Regenerate
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                Generate Questions
              </>
            )}
          </Button>
          {meta?.usedResume && (
            <StatusBadge tone="success">Personalized with Resume</StatusBadge>
          )}
        </div>
      </Card>

      {questions.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              Generated Questions ({questions.length})
            </h2>
            {meta?.model && (
              <span className="text-xs text-ink-muted">
                Powered by {meta.model}
              </span>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {questions.map((item) => (
              <Card
                key={item.id}
                padding="md"
                className="flex min-w-0 flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone="neutral">{item.category}</StatusBadge>
                    <StatusBadge
                      tone={DIFFICULTY_TONE[item.difficulty] || 'neutral'}
                    >
                      {item.difficulty}
                    </StatusBadge>
                  </div>

                  <p className="text-sm leading-relaxed font-semibold text-ink wrap-anywhere">
                    {item.question}
                  </p>

                  {item.focus && (
                    <p className="text-xs text-ink-muted wrap-anywhere">
                      Focus: {item.focus}
                    </p>
                  )}

                  {item.followUps?.length > 0 && (
                    <div className="space-y-1.5 border-t border-border pt-3">
                      <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                        Follow-up questions
                      </p>
                      <ul className="space-y-1 text-xs leading-relaxed text-ink-secondary">
                        {item.followUps.map((fq, idx) => (
                          <li key={idx} className="wrap-anywhere">
                            • {fq}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleStartInterview(item)}
                  >
                    <Mic className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Start Interview
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopy(item)}
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
