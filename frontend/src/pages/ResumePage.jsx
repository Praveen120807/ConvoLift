import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  Code2,
  FileUp,
  FolderGit2,
  GraduationCap,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { SkillsMatchSection } from '../components/resume/SkillsMatchSection';
import {
  deleteResume,
  fetchCurrentResume,
  generateResumeQuestions,
  pollResumeStatus,
  uploadResumePdf,
} from '../utils/resumeApi';

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ATTEMPTS = 36; // ~90s max
const QUESTION_CATEGORIES = ['Introduction', 'Technical', 'Behavioural', 'HR'];

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export function ResumePage() {
  const fileInputRef = useRef(null);
  const pollTimerRef = useRef(null);
  const pollCountRef = useRef(0);

  const [resume, setResume] = useState(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [pollStatusLabel, setPollStatusLabel] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [jobDescription, setJobDescription] = useState('');
  const [error, setError] = useState(null);
  const [questionError, setQuestionError] = useState(null);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setIsPolling(false);
  };

  const startPolling = (resumeId) => {
    stopPolling();
    pollCountRef.current = 0;
    setIsPolling(true);
    setPollStatusLabel('Processing your PDF with Sarvam Document AI…');

    const tick = async () => {
      pollCountRef.current += 1;
      try {
        const data = await pollResumeStatus(resumeId);
        const nextResume = data.resume;
        setResume(nextResume);

        if (nextResume?.status === 'COMPLETED') {
          stopPolling();
          setPollStatusLabel('');
          return;
        }
        if (nextResume?.status === 'FAILED') {
          stopPolling();
          setPollStatusLabel('');
          setError(
            nextResume.errorMessage ||
              'Document AI could not process this PDF resume.'
          );
          return;
        }

        setPollStatusLabel(
          `Document AI status: ${data.jobStatus || 'processing'}…`
        );
      } catch (err) {
        stopPolling();
        setPollStatusLabel('');
        setError(err?.message || 'Error while checking processing status.');
        return;
      }

      if (pollCountRef.current >= MAX_POLL_ATTEMPTS) {
        stopPolling();
        setPollStatusLabel('');
        setError(
          'Resume processing is taking longer than expected. Refresh in a moment to check again.'
        );
        return;
      }

      pollTimerRef.current = setTimeout(tick, POLL_INTERVAL_MS);
    };

    pollTimerRef.current = setTimeout(tick, POLL_INTERVAL_MS);
  };

  useEffect(() => {
    let active = true;
    setIsLoadingInitial(true);
    fetchCurrentResume()
      .then((saved) => {
        if (!active) return;
        setResume(saved);
        if (saved?.jobDescription) {
          setJobDescription(saved.jobDescription);
        }
        if (saved?.status === 'PROCESSING') {
          startPolling(saved.id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Could not load your saved resume.');
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });

    return () => {
      active = false;
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processPdfFile = async (file) => {
    if (!file) return;

    setError(null);
    setQuestionError(null);

    if (file.type !== 'application/pdf') {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }
    if (file.size === 0) {
      setError('The selected PDF file is empty.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('PDF exceeds the 4 MB maximum upload limit.');
      return;
    }

    stopPolling();
    setIsUploading(true);
    try {
      const data = await uploadResumePdf(file);
      setResume(data.resume);
      setJobDescription('');
      startPolling(data.resume.id);
    } catch (err) {
      setError(err?.message || 'Could not upload your PDF resume.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    await processPdfFile(file);
  };

  const handleDrop = async (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading || isDeleting) return;
    const file = event.dataTransfer?.files?.[0];
    await processPdfFile(file);
  };

  const handleDelete = async () => {
    if (!resume?.id || isDeleting) return;
    stopPolling();
    setIsDeleting(true);
    setError(null);
    setQuestionError(null);
    try {
      await deleteResume(resume.id);
      setResume(null);
      setJobDescription('');
    } catch (err) {
      setError(err?.message || 'Could not delete your resume.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerateQuestions = async () => {
    if (!resume?.id || isGenerating || resume.status !== 'COMPLETED') return;
    setIsGenerating(true);
    setQuestionError(null);
    try {
      const data = await generateResumeQuestions({
        resumeId: resume.id,
        jobDescription,
      });
      setResume(data.resume);
    } catch (err) {
      setQuestionError(
        err?.message || 'Could not generate personalized questions.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const openFilePicker = () => {
    if (isUploading || isDeleting) return;
    fileInputRef.current?.click();
  };

  const hasQuestions = QUESTION_CATEGORIES.some(
    (cat) => (resume?.personalizedQuestions?.[cat]?.length || 0) > 0
  );

  const badgeMeta =
    resume?.status === 'COMPLETED'
      ? { label: 'Extracted · Ready', tone: 'success' }
      : resume?.status === 'PROCESSING'
        ? { label: 'Processing…', tone: 'accent' }
        : resume?.status === 'FAILED'
          ? { label: 'Processing Failed', tone: 'warning' }
          : { label: 'No Resume Yet', tone: 'neutral' };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Resume Intelligence"
        title="Resume"
        description="Upload your PDF resume for structured extraction via Sarvam Document AI, then generate tailored interview questions with Sarvam 105B."
        action={<StatusBadge tone={badgeMeta.tone}>{badgeMeta.label}</StatusBadge>}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileSelected}
        className="hidden"
        aria-label="Upload PDF resume"
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft p-4 text-xs text-ink"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
            strokeWidth={2}
          />
          <span className="min-w-0 leading-relaxed wrap-anywhere">{error}</span>
        </div>
      )}

      {isLoadingInitial ? (
        <Card
          padding="lg"
          className="flex items-center justify-center gap-2.5 py-14 text-sm text-ink-secondary"
        >
          <Loader2 className="h-4 w-4 animate-spin text-accent" strokeWidth={2} />
          <span>Loading your saved resume…</span>
        </Card>
      ) : !resume ? (
        <Card
          padding="lg"
          className={`border-dashed text-center transition-colors ${
            isDragging
              ? 'border-cyan bg-cyan-soft/40'
              : 'border-border-strong hover:border-accent-border'
          }`}
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className="mx-auto flex max-w-md flex-col items-center py-12 sm:py-16"
          >
            <div className="bg-brand-gradient flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm shadow-accent/25">
              <FileUp className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              {isDragging
                ? 'Drop your PDF resume here'
                : 'Drag & drop your PDF resume'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Extract your skills, education, projects, internships, experience,
              and certifications with Sarvam Document AI (PDF only, max 4 MB).
            </p>
            <Button
              variant="primary"
              size="lg"
              className="mt-6"
              onClick={openFilePicker}
              disabled={isUploading}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <FileUp className="h-4 w-4" strokeWidth={1.75} />
                  Select PDF Resume
                </>
              )}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Active Resume Header Card */}
          <Card
            padding="md"
            className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-ink wrap-anywhere">
                {resume.candidateName || resume.fileName}
              </p>
              <p className="text-xs text-ink-muted wrap-anywhere">
                {resume.fileName} · {formatBytes(resume.fileSize)}
              </p>
              {resume.rawSummary && (
                <p className="pt-1 text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                  {resume.rawSummary}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={openFilePicker}
                disabled={isUploading || isDeleting}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                Replace
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting || isUploading}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                {isDeleting ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          </Card>

          {/* Processing Progress Banner */}
          {(resume.status === 'PROCESSING' || isPolling) && (
            <Card
              padding="md"
              className="flex items-center gap-3 border-accent-border bg-accent-soft/45"
            >
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin text-accent"
                strokeWidth={2}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  {pollStatusLabel || 'Processing your resume…'}
                </p>
                <p className="text-xs text-ink-secondary">
                  Sarvam Document AI parses your PDF asynchronously, then we
                  structure the extracted fields into your account.
                </p>
              </div>
            </Card>
          )}

          {/* Extracted Sections */}
          {resume.status === 'COMPLETED' && (
            <>
              {/* Skills & Languages */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card padding="md" className="min-w-0 space-y-3">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-accent" strokeWidth={1.75} />
                    <h2 className="text-sm font-semibold text-ink">
                      Technical Skills
                    </h2>
                  </div>
                  {resume.technicalSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {resume.technicalSkills.map((skill) => (
                        <StatusBadge key={skill} tone="neutral">
                          {skill}
                        </StatusBadge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-muted">
                      No technical skills extracted.
                    </p>
                  )}
                </Card>

                <Card padding="md" className="min-w-0 space-y-3">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-accent" strokeWidth={1.75} />
                    <h2 className="text-sm font-semibold text-ink">
                      Programming Languages
                    </h2>
                  </div>
                  {resume.programmingLanguages.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {resume.programmingLanguages.map((lang) => (
                        <StatusBadge key={lang} tone="accent">
                          {lang}
                        </StatusBadge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-muted">
                      No programming languages extracted.
                    </p>
                  )}
                </Card>
              </div>

              {/* Education */}
              <Card padding="md" className="min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <GraduationCap
                    className="h-4 w-4 text-accent"
                    strokeWidth={1.75}
                  />
                  <h2 className="text-sm font-semibold text-ink">Education</h2>
                </div>
                {resume.education.length > 0 ? (
                  <div className="divide-y divide-border">
                    {resume.education.map((edu, idx) => (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                        <p className="text-sm font-medium text-ink wrap-anywhere">
                          {edu.degree || 'Program'}
                        </p>
                        <p className="text-xs text-ink-secondary wrap-anywhere">
                          {[edu.institution, edu.year]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {edu.details && (
                          <p className="mt-1 text-xs text-ink-muted wrap-anywhere">
                            {edu.details}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">
                    No education entries extracted.
                  </p>
                )}
              </Card>

              {/* Projects */}
              <Card padding="md" className="min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <FolderGit2
                    className="h-4 w-4 text-accent"
                    strokeWidth={1.75}
                  />
                  <h2 className="text-sm font-semibold text-ink">Projects</h2>
                </div>
                {resume.projects.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {resume.projects.map((proj, idx) => (
                      <div
                        key={idx}
                        className="min-w-0 rounded-lg border border-border bg-canvas p-3.5"
                      >
                        <p className="text-sm font-semibold text-ink wrap-anywhere">
                          {proj.name || `Project ${idx + 1}`}
                        </p>
                        {proj.description && (
                          <p className="mt-1 text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                            {proj.description}
                          </p>
                        )}
                        {proj.technologies?.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {proj.technologies.map((tech) => (
                              <StatusBadge key={tech} tone="neutral">
                                {tech}
                              </StatusBadge>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">
                    No projects extracted.
                  </p>
                )}
              </Card>

              {/* Experience & Internships */}
              <Card padding="md" className="min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <Briefcase
                    className="h-4 w-4 text-accent"
                    strokeWidth={1.75}
                  />
                  <h2 className="text-sm font-semibold text-ink">
                    Experience & Internships
                  </h2>
                </div>
                {resume.experience.length > 0 ||
                resume.internships.length > 0 ? (
                  <div className="divide-y divide-border">
                    {[
                      ...resume.experience.map((e) => ({
                        ...e,
                        _kind: 'Experience',
                      })),
                      ...resume.internships.map((e) => ({
                        ...e,
                        _kind: 'Internship',
                      })),
                    ].map((item, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-ink wrap-anywhere">
                            {item.role || item._kind}
                          </p>
                          <StatusBadge tone="neutral">{item._kind}</StatusBadge>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-secondary wrap-anywhere">
                          {[item.company, item.duration]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {item.highlights?.length > 0 && (
                          <ul className="mt-1.5 space-y-1 text-xs text-ink-secondary">
                            {item.highlights.map((h, i) => (
                              <li key={i} className="wrap-anywhere">
                                • {h}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">
                    No experience or internship entries extracted.
                  </p>
                )}
              </Card>

              {/* Certifications */}
              {resume.certifications.length > 0 && (
                <Card padding="md" className="min-w-0 space-y-3">
                  <div className="flex items-center gap-2">
                    <Award
                      className="h-4 w-4 text-accent"
                      strokeWidth={1.75}
                    />
                    <h2 className="text-sm font-semibold text-ink">
                      Certifications
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {resume.certifications.map((cert) => (
                      <StatusBadge key={cert} tone="success">
                        {cert}
                      </StatusBadge>
                    ))}
                  </div>
                </Card>
              )}

              {/* Personalized Interview Questions Generator */}
              <Card padding="lg" className="space-y-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      className="h-4 w-4 text-accent"
                      strokeWidth={1.75}
                    />
                    <h2 className="text-base font-semibold text-ink">
                      Personalized Interview Questions
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Optionally paste a target job description below. Sarvam 105B
                    tailors questions from your resume skills, projects,
                    education, experience, and the role.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="job-description"
                    className="block text-xs font-medium text-ink"
                  >
                    Job description (optional)
                  </label>
                  <textarea
                    id="job-description"
                    rows={4}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste the job description or key requirements here…"
                    disabled={isGenerating}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
                  />
                </div>

                {questionError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-xs text-ink wrap-anywhere"
                  >
                    {questionError}
                  </div>
                )}

                <Button
                  variant="accent"
                  size="lg"
                  onClick={handleGenerateQuestions}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating questions…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                      Generate Personalized Questions
                    </>
                  )}
                </Button>

                {hasQuestions && (
                  <div className="grid gap-4 pt-2 md:grid-cols-2">
                    {QUESTION_CATEGORIES.map((category) => {
                      const items = resume.personalizedQuestions?.[category] || [];
                      if (items.length === 0) return null;
                      return (
                        <div
                          key={category}
                          className="min-w-0 space-y-2.5 rounded-xl border border-border bg-canvas p-4"
                        >
                          <StatusBadge tone="accent">{category}</StatusBadge>
                          <ul className="space-y-2 text-xs leading-relaxed text-ink">
                            {items.map((q, idx) => (
                              <li key={idx} className="wrap-anywhere">
                                {idx + 1}. {q}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Semantic Skills Match (EmbeddingGemma 2) */}
              <SkillsMatchSection
                resumeId={resume.id}
                jobDescription={jobDescription}
                personalizedQuestions={resume.personalizedQuestions}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
