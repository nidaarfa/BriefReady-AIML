import { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Copy,
  User,
  Code2,
  FileSearch,
  Compass,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  FileDown,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useBrief, INITIAL_SIGN_OFF } from '../context/BriefContext.jsx';
import {
  analyseProject,
  createShareLink,
  fetchSharedBrief,
  saveSharedBrief,
  submitSignOff,
  revokeShareLink,
} from '../services/api.js';
import {
  formatConfirmedSection,
  formatUnclearSection,
  formatMissingSection,
  formatQuestionsSection,
  formatDeliverablesSection,
  formatAssumptionsSection,
  formatCompleteBrief,
} from '../utils/briefFormatter.js';
import { exportBriefToPdf } from '../utils/pdfExporter.js';
import EditableText from '../components/EditableText.jsx';
import LoadingProgress from '../components/LoadingProgress.jsx';
import ConfirmedSection from '../components/studio/ConfirmedSection.jsx';
import UnclearSection from '../components/studio/UnclearSection.jsx';
import MissingSection from '../components/studio/MissingSection.jsx';
import QuestionsSection from '../components/studio/QuestionsSection.jsx';
import DeliverablesSection from '../components/studio/DeliverablesSection.jsx';
import AssumptionsRisksSection from '../components/studio/AssumptionsRisksSection.jsx';
import OriginalRequestPanel from '../components/studio/OriginalRequestPanel.jsx';
import VisualProjectMap from '../components/studio/VisualProjectMap.jsx';
import VersionDiffPanel from '../components/studio/VersionDiffPanel.jsx';
import ShareAndSignOffBar from '../components/studio/ShareAndSignOffBar.jsx';
import MlClassificationSection from '../components/studio/MlClassificationSection.jsx';

const CLARITY_BADGE = {
  Clear: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Partially Clear': 'bg-amber-50 text-amber-800 border-amber-200',
  'Very Vague': 'bg-rose-50 text-rose-700 border-rose-200',
};

const UPDATE_STEPS = [
  'Reading your answers...',
  'Promoting confirmed decisions with verbatim evidence...',
  'Updating visual sitemap, questions & deliverables...',
  'Preparing your updated brief & version diff...',
];

export default function BriefStudioPage() {
  const { token: routeToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const {
    brief,
    previousBrief,
    shareMeta,
    setShareMeta,
    signOff,
    setSignOff,
    applyUpdatedBrief,
    hydrateSharedRecord,
    setAnalyserInput,
    viewMode,
    setViewMode,
    copyText,
    showToast,
    updateBriefField,
    updateListItem,
    addListItem,
    removeListItem,
  } = useBrief();

  const [regenerating, setRegenerating] = useState(false);
  const [regenerateError, setRegenerateError] = useState('');

  // Shared review link loading & actions
  const [loadingShared, setLoadingShared] = useState(Boolean(routeToken));
  const [sharedLoadError, setSharedLoadError] = useState('');
  const [shareBusy, setShareBusy] = useState('');
  const [shareError, setShareError] = useState('');

  // Load shared brief when visiting /review/:token
  useEffect(() => {
    const requestedView = searchParams.get('view');
    if (requestedView === 'client' || requestedView === 'developer') {
      setViewMode(requestedView);
    }

    if (!routeToken) {
      setLoadingShared(false);
      setSharedLoadError('');
      return;
    }

    // Skip refetch if this exact token is already hydrated in memory
    if (shareMeta?.token === routeToken && brief) {
      setLoadingShared(false);
      return;
    }

    let cancelled = false;
    setLoadingShared(true);
    setSharedLoadError('');

    fetchSharedBrief(routeToken)
      .then((record) => {
        if (cancelled) return;
        hydrateSharedRecord(record);
      })
      .catch((err) => {
        if (cancelled) return;
        setSharedLoadError(
          err?.message || 'We could not load this shared project brief. It may have expired.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingShared(false);
      });

    return () => {
      cancelled = true;
    };
  }, [routeToken, searchParams, shareMeta?.token, brief, hydrateSharedRecord, setViewMode]);

  const answeredQuestions = (brief?.clarificationQuestions || []).filter((q) => q.answer?.trim());
  const clarifiedUnclear = (brief?.unclearRequirements || []).filter((u) => u.answer?.trim());
  const decidedMissing = (brief?.missingInformation || []).filter((m) => m.answer?.trim());
  const totalAnsweredCount =
    answeredQuestions.length + clarifiedUnclear.length + decidedMissing.length;

  const handleRegenerateWithAnswers = async () => {
    if (!brief || totalAnsweredCount === 0) return;

    setRegenerateError('');
    setRegenerating(true);

    try {
      const snapshotBefore = brief;
      const lines = [
        ...answeredQuestions.map((q) => `- ${q.question} Answer: ${q.answer.trim()}`),
        ...clarifiedUnclear.map(
          (u) =>
            `- Clarification for "${u.originalWording || u.title}": ${u.answer.trim()}`
        ),
        ...decidedMissing.map((m) => `- ${m.title}: ${m.answer.trim()}`),
      ];

      const combinedRequest = `${brief.originalRequest}\n\nAdditional clarifications answered by the client:\n${lines.join('\n')}`.slice(
        0,
        7950
      );

      setAnalyserInput(combinedRequest);
      const updatedBrief = await analyseProject(combinedRequest, brief.source || 'manual');
      applyUpdatedBrief(updatedBrief);

      // If this brief is already shared, persist the updated brief + previous snapshot automatically
      if (shareMeta?.token) {
        try {
          const saved = await saveSharedBrief(shareMeta.token, {
            brief: updatedBrief,
            previousBrief: snapshotBefore,
            signOff,
          });
          setShareMeta((prev) =>
            prev ? { ...prev, updatedAt: saved.updatedAt, expiresAt: saved.expiresAt } : prev
          );
        } catch {
          // Non-fatal: user can still click Save latest edits
        }
      }

      showToast('Project brief updated — check the Version Diff below!', 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setRegenerateError(
        err?.message ||
          'Could not update the brief right now. Your answers are still saved—please try again.'
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleCreateShare = async (expiresInDays = 14) => {
    if (!brief) return;
    setShareError('');
    setShareBusy('create');
    try {
      const saved = await createShareLink({
        brief,
        previousBrief,
        signOff,
        expiresInDays,
      });
      hydrateSharedRecord(saved);
      showToast('Shareable review link created!', 'success');
      navigate(`/review/${saved.token}?view=${viewMode}`, { replace: true });
    } catch (err) {
      setShareError(err?.message || 'Could not create a shareable link right now.');
    } finally {
      setShareBusy('');
    }
  };

  const handleSaveShare = async () => {
    if (!brief || !shareMeta?.token) return;
    setShareError('');
    setShareBusy('save');
    try {
      const saved = await saveSharedBrief(shareMeta.token, {
        brief,
        previousBrief,
        signOff,
      });
      hydrateSharedRecord(saved);
      showToast('Latest edits saved to your shareable link!', 'success');
    } catch (err) {
      setShareError(err?.message || 'Could not save changes to the link right now.');
    } finally {
      setShareBusy('');
    }
  };

  const handleRevokeShare = async () => {
    if (!shareMeta?.token) return;
    setShareError('');
    setShareBusy('revoke');
    try {
      await revokeShareLink(shareMeta.token);
      setShareMeta(null);
      showToast('Shareable link revoked and deleted from storage.', 'success');
      if (routeToken) {
        navigate('/studio', { replace: true });
      }
    } catch (err) {
      setShareError(err?.message || 'Could not revoke this link right now.');
    } finally {
      setShareBusy('');
    }
  };

  const handleSignOff = async ({ role, signed, name, note }) => {
    setShareError('');
    const nextLocalSignOff = {
      ...(signOff || INITIAL_SIGN_OFF()),
      [role]: {
        signed,
        name: signed ? name : '',
        note: signed ? note : '',
        signedAt: signed ? new Date().toISOString() : null,
      },
    };

    if (!shareMeta?.token) {
      setSignOff(nextLocalSignOff);
      showToast(
        signed
          ? `${role === 'client' ? 'Client' : 'Developer'} sign-off recorded! Create a share link to persist it.`
          : 'Sign-off withdrawn.',
        'success'
      );
      return;
    }

    setShareBusy('signoff');
    try {
      const saved = await submitSignOff(shareMeta.token, { role, signed, name, note });
      hydrateSharedRecord(saved);
      showToast(
        saved.alignmentStatus === 'mutually_approved'
          ? 'Brief is now mutually approved by both Client and Developer!'
          : signed
          ? `${role === 'client' ? 'Client' : 'Developer'} sign-off saved!`
          : 'Sign-off withdrawn.',
        'success'
      );
    } catch (err) {
      setShareError(err?.message || 'Could not update sign-off status right now.');
    } finally {
      setShareBusy('');
    }
  };

  const handleExportPdf = () => {
    try {
      exportBriefToPdf({ brief, previousBrief, signOff, viewMode });
      showToast('Branded PDF brief downloaded!', 'success');
    } catch {
      showToast('Could not generate PDF right now. Try Copy complete brief instead.', 'error');
    }
  };

  // Loading state for /review/:token
  if (loadingShared) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="card flex flex-col items-center p-10 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden="true" />
          <h1 className="mt-4 font-heading text-lg font-bold text-ink">
            Loading shared project brief...
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Fetching saved requirements, visual map, and sign-off status.
          </p>
        </div>
      </div>
    );
  }

  // Error state for expired or invalid /review/:token
  if (routeToken && sharedLoadError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="card border-rose-200 p-8 text-center sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
            Shared brief unavailable
          </h1>
          <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-ink-secondary">
            {sharedLoadError}
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/analyse" className="btn-primary w-full sm:w-auto">
              <FileSearch className="h-4 w-4" />
              Analyse a new request
            </Link>
            <Link to="/discover" className="btn-secondary w-full sm:w-auto">
              <Compass className="h-4 w-4" />
              Start Guided Discovery
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Helpful empty state when user visits Brief Studio before analysing a project
  if (!brief) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="card p-8 text-center sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
            Your Brief Studio is ready when you are
          </h1>
          <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-ink-secondary">
            Once you analyse a client request, upload a brief document, or finish Guided Discovery,
            your editable project brief, visual sitemap, shareable link, and PDF export will appear
            right here.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/analyse" className="btn-primary w-full sm:w-auto">
              <FileSearch className="h-4 w-4" />
              Analyse a project request
            </Link>
            <Link to="/discover" className="btn-secondary w-full sm:w-auto">
              <Compass className="h-4 w-4" />
              Discover my idea
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const clarityClass =
    CLARITY_BADGE[brief.clarityLevel] || 'bg-slate-100 text-ink-secondary border-slate-200';
  const highPriorityCount = (brief.clarificationQuestions || []).filter(
    (q) => q.priority === 'HIGH'
  ).length;
  const isDev = viewMode === 'developer';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Studio Top Bar: Mode Switcher + Export PDF + Copy Brief */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
              {brief.projectCategory}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${clarityClass}`}
            >
              Clarity: {brief.clarityLevel}
            </span>
            {isDev && brief.verificationSummary && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Evidence verified
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            Everything below is editable. Your latest edits are automatically included when you
            copy, save, or export to PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Client View / Developer View Toggle */}
          <div
            role="group"
            aria-label="Brief viewing mode"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-soft"
          >
            <button
              type="button"
              onClick={() => setViewMode('client')}
              aria-pressed={viewMode === 'client'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'client'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Client View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('developer')}
              aria-pressed={viewMode === 'developer'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'developer'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              Developer View
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="btn-secondary px-3.5 py-2 text-xs sm:text-sm"
          >
            <FileDown className="h-4 w-4" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                formatCompleteBrief(brief, viewMode),
                `${isDev ? 'Developer' : 'Client'} brief copied with your latest edits!`
              )
            }
            className="btn-primary px-4 py-2 text-xs sm:text-sm"
          >
            <Copy className="h-4 w-4" />
            {isDev ? 'Copy developer brief' : 'Copy client brief'}
          </button>
        </div>
      </div>

      {/* Mode orientation banner + Developer Diagnostics Strip */}
      {isDev ? (
        <div className="mt-5 rounded-2xl border border-slate-800/15 bg-slate-900 px-4 py-3.5 text-xs text-slate-200 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-brand-300" aria-hidden="true" />
              <strong className="text-white">Developer View:</strong>
              <span className="text-slate-300">
                Full audit mode with verbatim evidence quotes, tech notes, contradictions, visual
                architecture, and verification diagnostics.
              </span>
            </div>
          </div>

          {brief.verificationSummary && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-700/80 pt-3 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-800/80 px-3 py-2">
                <p className="text-[11px] text-slate-400">Verified quotes</p>
                <p className="mt-0.5 text-sm font-bold text-emerald-400">
                  {brief.verificationSummary.verifiedConfirmedCount +
                    brief.verificationSummary.verifiedUnclearCount}
                  /{brief.verificationSummary.totalEvidenceChecked}
                </p>
              </div>
              <div className="rounded-lg bg-slate-800/80 px-3 py-2">
                <p className="text-[11px] text-slate-400">Downgraded items</p>
                <p className="mt-0.5 text-sm font-bold text-amber-300">
                  {brief.verificationSummary.downgradedCount}
                </p>
              </div>
              <div className="rounded-lg bg-slate-800/80 px-3 py-2">
                <p className="text-[11px] text-slate-400">Contradictions</p>
                <p className="mt-0.5 text-sm font-bold text-rose-300">
                  {brief.contradictions?.length || 0}
                </p>
              </div>
              <div className="rounded-lg bg-slate-800/80 px-3 py-2">
                <p className="text-[11px] text-slate-400">High-priority Qs</p>
                <p className="mt-0.5 text-sm font-bold text-brand-300">{highPriorityCount}</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-brand-100 bg-brand-50/50 px-4 py-3 text-xs text-ink-secondary">
          <strong className="text-ink">Client View:</strong> Everything explained in simple terms
          without technical jargon — focused on what we understood, a visual preview of your
          project, questions to answer before starting, and what will be created for you.
        </div>
      )}

      {/* Project Title, Overview & Objective Card */}
      <section className="card mt-6 p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Project Title
        </p>
        <div className="mt-1">
          <EditableText
            value={brief.projectTitle}
            onSave={(val) => updateBriefField('projectTitle', val)}
            displayClassName="font-heading text-xl font-bold text-ink sm:text-2xl"
            editLabel="Edit project title"
          />
        </div>

        <div className="mt-5 grid gap-5 border-t border-slate-100 pt-5 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {isDev ? 'Project Overview' : 'In simple words'}
            </p>
            <div className="mt-1.5">
              <EditableText
                value={brief.projectOverview}
                onSave={(val) => updateBriefField('projectOverview', val)}
                multiline
                displayClassName="text-sm leading-relaxed text-ink-secondary"
                editLabel="Edit project overview"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {isDev ? 'Project Objective' : 'Main goal'}
            </p>
            <div className="mt-1.5">
              <EditableText
                value={brief.projectObjective}
                onSave={(val) => updateBriefField('projectObjective', val)}
                multiline
                displayClassName="text-sm leading-relaxed text-ink-secondary"
                editLabel="Edit project objective"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Studio Sections */}
      {regenerating ? (
        <div className="mt-6">
          <LoadingProgress
            steps={UPDATE_STEPS}
            subtitle="Updating your project brief with your answers — this takes just a few seconds."
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Improvement 3: Before vs. After Version Diff (automatically shown after clarification update) */}
          {previousBrief && (
            <VersionDiffPanel previousBrief={previousBrief} currentBrief={brief} />
          )}

          {/* Improvement 2: Persistent Shareable Review Links & Mutual Sign-Off */}
          <ShareAndSignOffBar
            shareMeta={shareMeta}
            signOff={signOff}
            onCreateShare={handleCreateShare}
            onSaveShare={handleSaveShare}
            onRevokeShare={handleRevokeShare}
            onSignOff={handleSignOff}
            onCopy={copyText}
            busyAction={shareBusy}
            error={shareError}
          />

          <ConfirmedSection
            items={brief.confirmedRequirements || []}
            viewMode={viewMode}
            onUpdate={updateListItem}
            onAdd={addListItem}
            onRemove={removeListItem}
            onCopy={() =>
              copyText(
                formatConfirmedSection(brief, viewMode),
                'Confirmed requirements copied!'
              )
            }
          />

          {/* AIML Extension: Two-Stage ML Requirement Classification (separate from Gemini) */}
          <MlClassificationSection
            mlClassification={brief.mlClassification}
            viewMode={viewMode}
          />

          {/* Improvement 1: Interactive Visual Project Map (Sitemap + User Flow) */}
          <VisualProjectMap
            projectTitle={brief.projectTitle}
            projectMap={brief.projectMap}
            viewMode={viewMode}
            onUpdateProjectMap={(nextMap) => updateBriefField('projectMap', nextMap)}
          />

          {!isDev && (
            <QuestionsSection
              items={brief.clarificationQuestions || []}
              viewMode={viewMode}
              onUpdate={updateListItem}
              onAdd={addListItem}
              onRemove={removeListItem}
              onCopy={() =>
                copyText(formatQuestionsSection(brief), 'Clarification questions copied!')
              }
              onRegenerateWithAnswers={handleRegenerateWithAnswers}
              regenerating={regenerating}
              regenerateError={regenerateError}
            />
          )}

          <UnclearSection
            items={brief.unclearRequirements || []}
            viewMode={viewMode}
            onUpdate={updateListItem}
            onAdd={addListItem}
            onRemove={removeListItem}
            regenerating={regenerating}
            onCopy={() =>
              copyText(formatUnclearSection(brief), 'Unclear items copied!')
            }
          />

          <MissingSection
            items={brief.missingInformation || []}
            projectCategory={brief.projectCategory}
            viewMode={viewMode}
            onUpdate={updateListItem}
            onAdd={addListItem}
            onRemove={removeListItem}
            regenerating={regenerating}
            onCopy={() =>
              copyText(formatMissingSection(brief), 'Missing information copied!')
            }
          />

          {isDev && (
            <QuestionsSection
              items={brief.clarificationQuestions || []}
              viewMode={viewMode}
              onUpdate={updateListItem}
              onAdd={addListItem}
              onRemove={removeListItem}
              onCopy={() =>
                copyText(formatQuestionsSection(brief), 'Clarification questions copied!')
              }
              onRegenerateWithAnswers={handleRegenerateWithAnswers}
              regenerating={regenerating}
              regenerateError={regenerateError}
            />
          )}

          <DeliverablesSection
            items={brief.deliverables || []}
            viewMode={viewMode}
            onUpdate={updateListItem}
            onAdd={addListItem}
            onRemove={removeListItem}
            onCopy={() =>
              copyText(formatDeliverablesSection(brief), 'Deliverables checklist copied!')
            }
          />

          <AssumptionsRisksSection
            assumptions={brief.assumptionsAndDecisions || []}
            contradictions={brief.contradictions || []}
            technicalConsiderations={brief.technicalConsiderations || []}
            verificationSummary={brief.verificationSummary}
            viewMode={viewMode}
            onRemove={removeListItem}
            onCopy={() =>
              copyText(formatAssumptionsSection(brief), 'Assumptions & open decisions copied!')
            }
          />

          <OriginalRequestPanel
            originalRequest={brief.originalRequest}
            source={brief.source}
            viewMode={viewMode}
            onCopy={() => copyText(brief.originalRequest, 'Original request copied!')}
          />
        </div>
      )}

      {/* Sticky floating bar whenever the user has answered any Question, Unclear, or Missing item */}
      {totalAnsweredCount > 0 && !regenerating && (
        <div className="sticky bottom-4 z-30 mt-6 rounded-2xl border border-brand-200 bg-white/95 p-4 shadow-lg backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">
                {totalAnsweredCount} {totalAnsweredCount === 1 ? 'answer' : 'answers'} ready to
                add to your brief
              </p>
              <p className="text-xs text-ink-secondary">
                Click to turn your answers into verified confirmed requirements and view the
                before-vs-after diff.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRegenerateWithAnswers}
              className="btn-primary shrink-0 px-5 py-2.5 text-xs sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              {isDev ? 'Regenerate brief with answers' : 'Create updated brief'}
            </button>
          </div>
          {regenerateError && (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
              {regenerateError}
            </p>
          )}
        </div>
      )}

      {/* Bottom Next Steps */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="text-sm text-ink-secondary">
          <strong className="text-ink">Ready to share this brief?</strong> Export a branded PDF,
          copy the full brief with all your edits, or start a new analysis.
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/analyse" className="btn-secondary text-xs">
            Analyse another request
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button type="button" onClick={handleExportPdf} className="btn-secondary text-xs">
            <FileDown className="h-3.5 w-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() =>
              copyText(
                formatCompleteBrief(brief, viewMode),
                'Complete project brief copied with your latest edits!'
              )
            }
            className="btn-primary text-xs"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy complete brief
          </button>
        </div>
      </div>
    </div>
  );
}
