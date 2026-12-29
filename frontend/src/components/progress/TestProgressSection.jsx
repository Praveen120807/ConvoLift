import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ClipboardCheck, Loader2 } from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import {
  fetchCommunicationIntelligence,
  fetchTestAnalytics,
} from '../../utils/testApi';
import { TestScoreTrendsSection } from './TestScoreTrendsSection';
import { TestLanguagePerformanceSection } from './TestLanguagePerformanceSection';
import { TestNineDimensionsSection } from './TestNineDimensionsSection';
import { TestCategoryPerformanceSection } from './TestCategoryPerformanceSection';
import { TestHistorySection } from './TestHistorySection';
import { CommunicationIntelligenceSection } from './CommunicationIntelligenceSection';
import { PracticeVsPerformanceSection } from './PracticeVsPerformanceSection';

export function TestProgressSection() {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [intelLanguage, setIntelLanguage] = useState('all');
  const [intelligence, setIntelligence] = useState(null);
  const [intelLoading, setIntelLoading] = useState(true);
  const [intelError, setIntelError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchTestAnalytics()
      .then((res) => {
        if (active) setAnalytics(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Could not load Test analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setIntelLoading(true);
    setIntelError(null);
    fetchCommunicationIntelligence(intelLanguage)
      .then((res) => {
        if (active) setIntelligence(res);
      })
      .catch((err) => {
        if (active)
          setIntelError(
            err?.message || 'Could not load Communication Intelligence.'
          );
      })
      .finally(() => {
        if (active) setIntelLoading(false);
      });
    return () => {
      active = false;
    };
  }, [intelLanguage]);

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-cyan uppercase">
            Formal Assessments (Separate from Practice)
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">
            ConvoLift Test Growth Analytics
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Timed AI-led interview scores, 9-dimension skill trends, and language performance tracked separately from Record practice.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/test')}>
          <ClipboardCheck className="h-3.5 w-3.5" />
          New Test Assessment
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft p-4 text-xs text-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card padding="lg" className="flex items-center justify-center gap-2.5 py-12 text-xs text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span>Loading Test assessment analytics…</span>
        </Card>
      ) : (
        <div className="space-y-10">
          <TestScoreTrendsSection
            overview={analytics?.overview}
            scoreTrends={analytics?.scoreTrends || []}
          />
          <TestLanguagePerformanceSection
            languageBreakdown={analytics?.languageBreakdown || []}
          />
          <TestNineDimensionsSection
            nineDimensions={analytics?.nineDimensions || []}
          />
          <TestCategoryPerformanceSection
            categoryBreakdown={analytics?.categoryBreakdown || []}
          />
          <TestHistorySection assessments={analytics?.assessments || []} />

          {intelError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft p-4 text-xs text-ink"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <span>{intelError}</span>
            </div>
          )}

          {intelLoading && !intelligence ? (
            <Card
              padding="lg"
              className="flex items-center justify-center gap-2.5 py-10 text-xs text-ink-muted"
            >
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              <span>Analyzing communication intelligence…</span>
            </Card>
          ) : (
            <>
              <CommunicationIntelligenceSection
                intelligence={intelligence}
                selectedLanguage={intelLanguage}
                onLanguageChange={setIntelLanguage}
              />
              <PracticeVsPerformanceSection
                practiceVsPerformance={intelligence?.practiceVsPerformance}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}
