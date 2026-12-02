"use client";

import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/app/auth/useAuth";
import { GrabarFeedbackPanel } from "@/components/admin/GrabarFeedbackPanel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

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
}

interface SubmissionComment {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
}

interface FeedbackVideo {
  id: string;
  url: string;
  mime: string;
  size: number;
  uploaded_at: string;
}

interface SubmissionDetail {
  submission: { id: string; content: string; status: string };
  student: { display_name: string; email: string };
  assignment: { title: string };
  rubric: RubricReport | null;
  comments: SubmissionComment[];
  feedback_video?: FeedbackVideo | null;
}

function formatAverage(value: number | null): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

function formatDate(value?: string): string {
  if (!value) return "";
  return new Date(value).toLocaleString();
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
          <div className="mb-1 text-xs text-muted-foreground">{formatDate(c.created_at)}</div>
          <p className="whitespace-pre-wrap">{c.body}</p>
        </li>
      ))}
    </ul>
  );
}

export default function EntregaDetailPage() {
  const t = useTranslations("admin.cursos");
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;
  const submissionId = params.submissionId as string;

  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const fetchDetail = useCallback(async (opts?: { soft?: boolean }) => {
    // Soft refresh keeps GrabarFeedbackPanel mounted (warn/record UI survives comment/video saves).
    if (!opts?.soft) setIsLoading(true);
    setError("");
    try {
      const result = await apiClient<SubmissionDetail>(apiUrl(`/api/courses/${courseId}/submissions/${submissionId}`));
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
  }, [courseId, submissionId, t]);

  useEffect(() => {
    if (isAuthenticated) void fetchDetail();
  }, [isAuthenticated, fetchDetail]);

  const handleComment = async (e: FormEvent) => {
    e.preventDefault();
    const body = commentBody.trim();
    if (!body || submitting) return;

    setSubmitting(true);
    setError("");
    setSuccessMsg("");
    try {
      const result = await apiClient.post(apiUrl(`/api/courses/${courseId}/submissions/${submissionId}/comments`), {
        body,
      });
      if (!result.success) {
        setError(result.error || t("errorGuardarComentario"));
        return;
      }
      setCommentBody("");
      setSuccessMsg(t("comentarioGuardado"));
      await fetchDetail({ soft: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("errorGuardarComentario"));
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
    if (uploadingVideo || !detail?.feedback_video) return;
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

  if (authLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div>
      <div className="mb-6">
        <Button variant="ghost" onClick={() => router.push(`/admin/cursos/${courseId}/entregas`)}>
          <ArrowLeft className="mr-2 size-4" />
          {t("entregas")}
        </Button>
      </div>

      {successMsg && (
        <div className="mb-4 rounded-md bg-green-100 p-3 text-sm text-green-800 dark:bg-green-900/30 dark:text-green-300">
          {successMsg}
        </div>
      )}

      {error && <div className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !detail ? (
        <p className="text-muted-foreground">{t("sinEntregas")}</p>
      ) : (
        <div className="space-y-8">
          <header>
            <h2 className="text-xl font-semibold">
              {detail.student.display_name} — {detail.assignment.title}
            </h2>
            <p className="text-sm text-muted-foreground">{detail.student.email}</p>
          </header>

          <section className="space-y-2">
            <h3 className="text-lg font-medium">{t("contenidoEntrega")}</h3>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm">
              {detail.submission.content}
            </pre>
          </section>

          {detail.rubric ? (
            <section className="space-y-2">
              <h3 className="text-lg font-medium">{t("informeRubrica")}</h3>
              {detail.rubric.level_descriptors?.length ? (
                <ul className="mb-3 space-y-1 text-sm text-muted-foreground">
                  {detail.rubric.level_descriptors.map((d) => (
                    <li key={d.level}>
                      <span className="font-medium text-foreground">{d.level}</span> — {d.label}: {d.meaning}
                    </li>
                  ))}
                </ul>
              ) : null}
              <RubricTable
                rubric={detail.rubric}
                pointsLabel={t("puntos")}
                averageLabel={t("mediaPonderada")}
                criticalHint={t("criticalHint")}
              />
            </section>
          ) : null}

          <section className="space-y-3">
            <h3 className="text-lg font-medium">{t("comentarioEstudiante")}</h3>
            <CommentsList comments={detail.comments} />
            <form onSubmit={handleComment} className="space-y-3">
              <Textarea
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={t("escribirComentarioPlaceholder")}
                rows={5}
                required
              />
              <Button type="submit" disabled={submitting || !commentBody.trim()}>
                {t("guardarComentario")}
              </Button>
            </form>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-medium">{t("videoFeedback")}</h3>
            <p className="text-sm text-muted-foreground">{t("videoFeedbackHint")}</p>
            {detail.feedback_video ? (
              <div className="space-y-2">
                {/* key remounts <video> when URL changes after replace-on-attach */}
                <video
                  key={detail.feedback_video.url}
                  className="max-h-64 w-full rounded-md border"
                  controls
                  data-testid="feedback-video-player"
                >
                  <source
                    src={apiUrl(detail.feedback_video.url)}
                    type={detail.feedback_video.mime || undefined}
                  />
                  <track kind="captions" />
                </video>
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploadingVideo}
                  data-testid="feedback-video-delete"
                  onClick={() => void handleVideoDelete()}
                >
                  {t("borrarVideo")}
                </Button>
              </div>
            ) : null}
            <GrabarFeedbackPanel busy={uploadingVideo} onUploadFile={async (file) => handleVideoUpload(file)} />
          </section>
        </div>
      )}
    </div>
  );
}
