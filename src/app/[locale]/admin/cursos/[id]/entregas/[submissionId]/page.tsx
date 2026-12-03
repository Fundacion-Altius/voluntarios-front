"use client";

import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/app/auth/useAuth";
import { GrabarFeedbackPanel } from "@/components/admin/GrabarFeedbackPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

type Translate = (key: string) => string;
type FeedbackTrack = "live_viernes" | "async_eligible";

interface RubricCriterion {
  code: string;
  title: string;
  weight: number;
  is_critical: boolean;
  level: number | null;
  evidence: string | null;
  points: number | null;
}

interface RubricReport {
  title: string;
  template_key?: string;
  level_descriptors?: Array<{ level: number; label: string; meaning: string }>;
  criteria: RubricCriterion[];
  totalPoints: number;
  maxPoints: number;
  weightedAverage: number | null;
  portfolio_gate_passed?: boolean | null;
  evaluation_status?: string;
  score_source?: string | null;
  rank?: number | null;
  feedback_track?: FeedbackTrack | null;
}

interface SubmissionComment {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  author_display_name?: string;
  author_email?: string;
}

interface FeedbackVideo {
  id: string;
  url: string;
  mime: string;
  size: number;
  uploaded_at: string;
  uploaded_by: string;
}

interface SubmissionDetail {
  submission: { id: string; content: string; status: string; published?: boolean };
  student: { display_name: string; email: string };
  assignment: { title: string };
  rubric: RubricReport | null;
  comments: SubmissionComment[];
  feedback_video?: FeedbackVideo | null;
  feedback_videos?: FeedbackVideo[];
  rank?: number | null;
  feedback_track?: FeedbackTrack | null;
}

function formatAverage(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

function formatDate(value?: string): string {
  if (!value) return "";
  return new Date(value).toLocaleString();
}

function trackLabel(track: FeedbackTrack | null | undefined, t: Translate): string | null {
  if (track === "live_viernes") return t("liveViernes");
  if (track === "async_eligible") return t("asyncElegible");
  return null;
}

function resolveVideos(detail: SubmissionDetail): FeedbackVideo[] {
  if (detail.feedback_videos?.length) return detail.feedback_videos;
  return detail.feedback_video ? [detail.feedback_video] : [];
}

function authorLabelForVideo(video: FeedbackVideo, comments: SubmissionComment[]): string {
  const match = comments.find((c) => c.author_id === video.uploaded_by);
  return match?.author_display_name || video.uploaded_by;
}

function RubricTable({
  rubric,
  pointsLabel,
  averageLabel,
  criticalHint,
}: {
  rubric: RubricReport;
  pointsLabel: string;
  averageLabel: string;
  criticalHint: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>
          {pointsLabel}: {rubric.totalPoints}/{rubric.maxPoints}
        </span>
        <span>
          {averageLabel}: {formatAverage(rubric.weightedAverage)}
        </span>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>{rubric.title}</TableHead>
              <TableHead>Peso</TableHead>
              <TableHead>Nivel</TableHead>
              <TableHead>Evidencia</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rubric.criteria.map((c) => (
              <TableRow key={c.code}>
                <TableCell className={c.is_critical ? "font-semibold text-amber-700 dark:text-amber-400" : ""}>
                  {c.code}
                  {c.is_critical ? (
                    <span className="ml-1 text-xs font-normal" title={criticalHint}>
                      *
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>{c.title}</TableCell>
                <TableCell>{c.weight}</TableCell>
                <TableCell>{c.level ?? "—"}</TableCell>
                <TableCell className="max-w-xs whitespace-pre-wrap text-sm text-muted-foreground">
                  {c.evidence || "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function CommentsList({ comments }: { comments: SubmissionComment[] }) {
  if (comments.length === 0) return null;
  return (
    <ul className="space-y-3">
      {comments.map((c) => (
        <li key={c.id} className="rounded-md border p-3 text-sm">
          <div className="mb-1 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{c.author_display_name || c.author_id}</span>
            {c.author_email ? <span>{c.author_email}</span> : null}
            <span>{formatDate(c.created_at)}</span>
          </div>
          <p className="whitespace-pre-wrap">{c.body}</p>
        </li>
      ))}
    </ul>
  );
}

function RankTrackPills({
  rank,
  trackText,
  t,
}: {
  rank: number | null;
  trackText: string | null;
  t: Translate;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {rank != null ? (
        <Badge variant="secondary" data-testid="submission-rank">
          {t("rank")} #{rank}
        </Badge>
      ) : null}
      {trackText ? (
        <Badge variant="outline" data-testid="submission-track">
          {trackText}
        </Badge>
      ) : null}
    </div>
  );
}

function AutoInformeSection({ rubric, t }: { rubric: RubricReport; t: Translate }) {
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-medium">{t("autoInforme")}</h3>
        <Badge variant="outline">{t("soloLectura")}</Badge>
      </div>
      {rubric.level_descriptors?.length ? (
        <ul className="mb-3 space-y-1 text-sm text-muted-foreground">
          {rubric.level_descriptors.map((d) => (
            <li key={d.level}>
              <span className="font-medium text-foreground">{d.level}</span> — {d.label}: {d.meaning}
            </li>
          ))}
        </ul>
      ) : null}
      <RubricTable
        rubric={rubric}
        pointsLabel={t("puntos")}
        averageLabel={t("mediaPonderada")}
        criticalHint={t("criticalHint")}
      />
    </section>
  );
}

function FeedbackForm({
  comments,
  commentBody,
  setCommentBody,
  submitting,
  canSave,
  onSubmit,
  t,
}: {
  comments: SubmissionComment[];
  commentBody: string;
  setCommentBody: (value: string) => void;
  submitting: boolean;
  canSave: boolean;
  onSubmit: (e: FormEvent) => void;
  t: Translate;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-medium">{t("comentarioEstudiante")}</h3>
      <CommentsList comments={comments} />
      <form onSubmit={onSubmit} className="space-y-3">
        <Textarea
          value={commentBody}
          onChange={(e) => setCommentBody(e.target.value)}
          placeholder={t("escribirComentarioPlaceholder")}
          rows={5}
        />
        <Button type="submit" disabled={submitting || !canSave} data-testid="guardar-feedback">
          {t("guardarFeedback")}
        </Button>
      </form>
    </section>
  );
}

function FeedbackVideosSection({
  videos,
  comments,
  uploadingVideo,
  onDelete,
  onUpload,
  t,
}: {
  videos: FeedbackVideo[];
  comments: SubmissionComment[];
  uploadingVideo: boolean;
  onDelete: () => void;
  onUpload: (file: File | null) => Promise<void>;
  t: Translate;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-medium">{t("videoFeedback")}</h3>
      <p className="text-sm text-muted-foreground">{t("videoFeedbackHint")}</p>
      {videos.map((video) => (
        <div key={video.id} className="space-y-2">
          <p className="text-xs text-muted-foreground">{authorLabelForVideo(video, comments)}</p>
          <video
            key={video.url}
            className="max-h-64 w-full rounded-md border"
            controls
            data-testid="feedback-video-player"
          >
            <source src={apiUrl(video.url)} type={video.mime || undefined} />
            <track kind="captions" />
          </video>
        </div>
      ))}
      {videos.length > 0 ? (
        <Button type="button" variant="outline" disabled={uploadingVideo} data-testid="feedback-video-delete" onClick={onDelete}>
          {t("borrarVideo")}
        </Button>
      ) : null}
      <GrabarFeedbackPanel busy={uploadingVideo} onUploadFile={onUpload} />
    </section>
  );
}

function PortfolioAdminSection({
  detail,
  publishing,
  onToggle,
  t,
}: {
  detail: SubmissionDetail;
  publishing: boolean;
  onToggle: (published: boolean) => void;
  t: Translate;
}) {
  const ready = detail.rubric?.portfolio_gate_passed === true;
  const published = detail.submission.published === true;
  return (
    <section className="space-y-3 rounded-md border p-4" data-testid="admin-portfolio-publish">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-medium">{t("portfolioAdmin")}</h3>
        <Badge variant={published ? "default" : "outline"}>
          {published ? t("portfolioPublicada") : t("portfolioPrivada")}
        </Badge>
        {!ready ? <Badge variant="secondary">{t("portfolioNoReady")}</Badge> : null}
      </div>
      <p className="text-sm text-muted-foreground">{t("portfolioAdminHint")}</p>
      <Button
        type="button"
        variant={published ? "destructive" : "default"}
        disabled={!ready || publishing}
        data-testid={published ? "admin-unpublish-pieza" : "admin-publish-pieza"}
        onClick={() => onToggle(!published)}
      >
        {published ? t("portfolioDespublicar") : t("portfolioPublicar")}
      </Button>
    </section>
  );
}

function EntregaDetailView({
  detail,
  commentBody,
  setCommentBody,
  submitting,
  uploadingVideo,
  publishingPortfolio,
  canSaveFeedback,
  canPublishPortfolio,
  onSaveFeedback,
  onVideoUpload,
  onVideoDelete,
  onPortfolioToggle,
  t,
}: {
  detail: SubmissionDetail;
  commentBody: string;
  setCommentBody: (value: string) => void;
  submitting: boolean;
  uploadingVideo: boolean;
  publishingPortfolio: boolean;
  canSaveFeedback: boolean;
  /** Tenant admin only — TA `teacher` must not see publish controls (API already 403s). */
  canPublishPortfolio: boolean;
  onSaveFeedback: (e: FormEvent) => void;
  onVideoUpload: (file: File | null) => Promise<void>;
  onVideoDelete: () => void;
  onPortfolioToggle: (published: boolean) => void;
  t: Translate;
}) {
  const videos = resolveVideos(detail);
  const rank = detail.rubric?.rank ?? detail.rank ?? null;
  const trackText = trackLabel(detail.rubric?.feedback_track ?? detail.feedback_track, t);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold">
          {detail.student.display_name} — {detail.assignment.title}
        </h2>
        <p className="text-sm text-muted-foreground">{detail.student.email}</p>
        <RankTrackPills rank={rank} trackText={trackText} t={t} />
      </header>

      <section className="space-y-2">
        <h3 className="text-lg font-medium">{t("contenidoEntrega")}</h3>
        <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm">
          {detail.submission.content}
        </pre>
      </section>

      {detail.rubric ? <AutoInformeSection rubric={detail.rubric} t={t} /> : null}

      {canPublishPortfolio ? (
        <PortfolioAdminSection
          detail={detail}
          publishing={publishingPortfolio}
          onToggle={onPortfolioToggle}
          t={t}
        />
      ) : null}

      <FeedbackForm
        comments={detail.comments}
        commentBody={commentBody}
        setCommentBody={setCommentBody}
        submitting={submitting}
        canSave={canSaveFeedback}
        onSubmit={onSaveFeedback}
        t={t}
      />

      <FeedbackVideosSection
        videos={videos}
        comments={detail.comments}
        uploadingVideo={uploadingVideo}
        onDelete={onVideoDelete}
        onUpload={onVideoUpload}
        t={t}
      />
    </div>
  );
}

export default function EntregaDetailPage() {
  const t = useTranslations("admin.cursos");
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;
  const submissionId = params.submissionId as string;
  const canPublishPortfolio = (user as { role?: string } | null)?.role === "admin";

  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [publishingPortfolio, setPublishingPortfolio] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const fetchDetail = useCallback(
    async (opts?: { soft?: boolean }) => {
      if (!opts?.soft) setIsLoading(true);
      setError("");
      try {
        const result = await apiClient<SubmissionDetail>(
          apiUrl(`/api/courses/${courseId}/submissions/${submissionId}`),
        );
        if (!result.success) {
          setError(result.error || t("errorCargarEntregas"));
          setDetail(null);
          return;
        }
        setDetail(result.data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : t("errorCargarEntregas"));
        setDetail(null);
      } finally {
        if (!opts?.soft) setIsLoading(false);
      }
    },
    [courseId, submissionId, t],
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchDetail().catch(() => undefined);
  }, [isAuthenticated, fetchDetail]);

  const videos = detail ? resolveVideos(detail) : [];
  const canSaveFeedback = Boolean(commentBody.trim() || videos.length > 0);

  const handleSaveFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSaveFeedback || submitting) return;
    setSubmitting(true);
    setError("");
    setSuccessMsg("");
    try {
      const body = commentBody.trim();
      const result = await apiClient.post(
        apiUrl(`/api/courses/${courseId}/submissions/${submissionId}/feedback`),
        body ? { body } : {},
      );
      if (!result.success) {
        setError(result.error || t("errorGuardarFeedback"));
        return;
      }
      setCommentBody("");
      setSuccessMsg(t("feedbackGuardado"));
      await fetchDetail({ soft: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("errorGuardarFeedback"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVideoUpload = async (file: File | null) => {
    if (!file || uploadingVideo) return;
    setUploadingVideo(true);
    setError("");
    setSuccessMsg("");
    try {
      const form = new FormData();
      form.append("file", file);
      const result = await apiClient.postForm(
        apiUrl(`/api/courses/${courseId}/submissions/${submissionId}/feedback-video`),
        form,
      );
      if (!result.success) {
        const message = result.error || t("errorSubirVideo");
        setError(message);
        throw new Error(message);
      }
      setSuccessMsg(t("videoSubido"));
      await fetchDetail({ soft: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("errorSubirVideo");
      setError(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleVideoDelete = async () => {
    if (uploadingVideo || videos.length === 0) return;
    setUploadingVideo(true);
    setError("");
    setSuccessMsg("");
    try {
      const result = await apiClient.delete(
        apiUrl(`/api/courses/${courseId}/submissions/${submissionId}/feedback-video`),
      );
      if (!result.success) {
        setError(result.error || t("errorBorrarVideo"));
        return;
      }
      setSuccessMsg(t("videoBorrado"));
      await fetchDetail({ soft: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("errorBorrarVideo"));
    } finally {
      setUploadingVideo(false);
    }
  };

  const handlePortfolioToggle = async (published: boolean) => {
    if (publishingPortfolio) return;
    setPublishingPortfolio(true);
    setError("");
    setSuccessMsg("");
    try {
      const result = await apiClient.post(
        apiUrl(`/api/portfolio/submissions/${submissionId}/publish`),
        { published },
      );
      if (!result.success) {
        setError(result.error || t("errorPortfolioPublish"));
        return;
      }
      setSuccessMsg(t("portfolioPublishOk"));
      await fetchDetail({ soft: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("errorPortfolioPublish"));
    } finally {
      setPublishingPortfolio(false);
    }
  };

  if (authLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  let body = <p className="text-muted-foreground">{t("sinEntregas")}</p>;
  if (isLoading) {
    body = (
      <div className="space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (detail) {
    body = (
      <EntregaDetailView
        detail={detail}
        commentBody={commentBody}
        setCommentBody={setCommentBody}
        submitting={submitting}
        uploadingVideo={uploadingVideo}
        publishingPortfolio={publishingPortfolio}
        canSaveFeedback={canSaveFeedback}
        canPublishPortfolio={canPublishPortfolio}
        onSaveFeedback={handleSaveFeedback}
        onVideoUpload={handleVideoUpload}
        onVideoDelete={() => {
          handleVideoDelete().catch(() => undefined);
        }}
        onPortfolioToggle={(published) => {
          handlePortfolioToggle(published).catch(() => undefined);
        }}
        t={t}
      />
    );
  }

  return (
    <div>
      <div className="mb-6">
        <Button variant="ghost" onClick={() => router.push(`/admin/cursos/${courseId}/entregas`)}>
          <ArrowLeft className="mr-2 size-4" />
          {t("entregas")}
        </Button>
      </div>

      {successMsg ? (
        <div className="mb-4 rounded-md bg-green-100 p-3 text-sm text-green-800 dark:bg-green-900/30 dark:text-green-300">
          {successMsg}
        </div>
      ) : null}

      {error ? <div className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div> : null}

      {body}
    </div>
  );
}
