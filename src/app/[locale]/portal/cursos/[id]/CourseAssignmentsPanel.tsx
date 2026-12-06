"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiClient, apiUrl } from "@/lib/apiClient";
import { StudentAvatar } from "@/components/courses/StudentAvatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Assignment {
  id: string;
  title: string;
  description: string | null;
}

type FeedbackTrack = "live_viernes" | "async_eligible";
type Translate = (key: string) => string;

interface StudentComment {
  id: string;
  body: string;
  created_at: string;
  author_id?: string;
  author_display_name?: string;
  author_email?: string;
}

interface FeedbackVideo {
  url: string;
  mime: string;
  uploaded_by?: string;
}

interface StudentSubmissionDetail {
  submission: {
    id: string;
    content: string;
    status: string;
    submitted_at: string;
  };
  assignment: { id: string; title: string };
  comments: StudentComment[];
  feedback_video: FeedbackVideo | null;
  feedback_videos?: FeedbackVideo[];
  rank?: number | null;
  feedback_track?: FeedbackTrack | null;
  own_outside_top3?: boolean;
}

interface RankingEntry {
  rank: number;
  submission_id: string;
  user_id: string;
  student_display_name: string;
  student_email: string;
  student_avatar_url?: string | null;
  weighted_average: number;
  feedback_track: FeedbackTrack;
}

interface RankingView {
  assignment_id: string;
  entries: RankingEntry[];
  own_outside_top3?: boolean;
}

function formatAverage(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

function trackLabel(track: FeedbackTrack | null | undefined, t: Translate): string | null {
  if (track === "live_viernes") return t("liveViernes");
  if (track === "async_eligible") return t("asyncElegible");
  return null;
}

function resolveVideos(detail: StudentSubmissionDetail): FeedbackVideo[] {
  if (detail.feedback_videos?.length) return detail.feedback_videos;
  return detail.feedback_video ? [detail.feedback_video] : [];
}

function authorForVideo(video: FeedbackVideo, comments: StudentComment[]): string {
  if (!video.uploaded_by) return "";
  const match = comments.find((c) => c.author_id === video.uploaded_by);
  return match?.author_display_name || video.uploaded_by;
}

function StatusBadges({
  detail,
  track,
  t,
}: {
  detail: StudentSubmissionDetail | null;
  track: string | null;
  t: Translate;
}) {
  return (
    <>
      {detail?.submission.status === "submitted" ? (
        <Badge variant="secondary">{t("estadoEntregada")}</Badge>
      ) : null}
      {detail?.rank != null ? (
        <Badge variant="outline" data-testid="student-rank">
          {t("rank")} #{detail.rank}
        </Badge>
      ) : null}
      {track ? (
        <Badge variant="outline" data-testid="student-track">
          {track}
        </Badge>
      ) : null}
    </>
  );
}

function AutoResultBlock({
  detail,
  track,
  t,
}: {
  detail: StudentSubmissionDetail;
  track: string | null;
  t: Translate;
}) {
  if (detail.rank == null && !track) return null;
  return (
    <div className="space-y-1 rounded-md border bg-muted/30 p-3 text-sm" data-testid="auto-result">
      <p className="font-medium">{t("resultadoAutomatico")}</p>
      {detail.rank != null ? (
        <p>
          {t("rank")}: #{detail.rank}
        </p>
      ) : null}
      {track ? <p>{track}</p> : null}
    </div>
  );
}

function StudentRankingBoard({
  entries,
  outsideTop3,
  t,
}: {
  entries: RankingEntry[];
  outsideTop3: boolean;
  t: Translate;
}) {
  if (entries.length === 0) return null;
  return (
    <div className="space-y-2 border-t pt-3" data-testid="student-ranking">
      <h3 className="text-sm font-medium">{t("ranking")}</h3>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("rank")}</TableHead>
              <TableHead>{t("estudiante")}</TableHead>
              <TableHead>{t("mediaPonderada")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.submission_id}>
                <TableCell>#{entry.rank}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <StudentAvatar
                      name={entry.student_display_name}
                      email={entry.student_email}
                      src={entry.student_avatar_url}
                    />
                    <span>{entry.student_display_name}</span>
                  </div>
                </TableCell>
                <TableCell>{formatAverage(entry.weighted_average)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {outsideTop3 ? (
        <p className="text-sm text-muted-foreground" data-testid="fuera-top3">
          {t("fueraTop3")}
        </p>
      ) : null}
    </div>
  );
}

function CommentsBlock({ comments, t }: { comments: StudentComment[]; t: Translate }) {
  if (comments.length === 0) return null;
  return (
    <div className="space-y-2 border-t pt-3">
      <h3 className="text-sm font-medium">{t("comentarioTA")}</h3>
      {comments.map((c) => (
        <div key={c.id} className="rounded-md bg-muted/50 p-3 text-sm">
          {(c.author_display_name || c.author_email) && (
            <p className="mb-1 text-xs text-muted-foreground">
              {[c.author_display_name, c.author_email].filter(Boolean).join(" · ")}
            </p>
          )}
          <p className="whitespace-pre-wrap">{c.body}</p>
        </div>
      ))}
    </div>
  );
}

function VideosBlock({
  videos,
  comments,
  t,
}: {
  videos: FeedbackVideo[];
  comments: StudentComment[];
  t: Translate;
}) {
  return (
    <>
      {videos.map((video, index) => {
        const author = authorForVideo(video, comments);
        return (
          <div key={`${video.url}-${index}`} className="space-y-2 border-t pt-3">
            <h3 className="text-sm font-medium">{t("videoFeedback")}</h3>
            {author ? <p className="text-xs text-muted-foreground">{author}</p> : null}
            <video
              key={video.url}
              controls
              className="w-full max-w-lg rounded-md"
              data-testid="feedback-video-player"
            >
              <source src={apiUrl(video.url)} type={video.mime || undefined} />
              <track kind="captions" />
            </video>
          </div>
        );
      })}
    </>
  );
}

async function fetchMySubmission(
  courseId: string,
  assignmentId: string,
): Promise<StudentSubmissionDetail | null> {
  const result = await apiClient<StudentSubmissionDetail>(
    apiUrl(`/api/courses/${courseId}/assignments/${assignmentId}/my-submission`),
  );
  return result.success && result.data ? result.data : null;
}

async function fetchRanking(courseId: string, assignmentId: string): Promise<RankingView | null> {
  const result = await apiClient<RankingView>(
    apiUrl(`/api/courses/${courseId}/assignments/${assignmentId}/ranking`),
  );
  return result.success && result.data ? result.data : null;
}

function AssignmentCardBody({
  assignmentId,
  enrolled,
  content,
  setContent,
  saving,
  error,
  success,
  detail,
  ranking,
  onSubmit,
  t,
}: {
  assignmentId: string;
  enrolled: boolean;
  content: string;
  setContent: (value: string) => void;
  saving: boolean;
  error: string | null;
  success: string | null;
  detail: StudentSubmissionDetail | null;
  ranking: RankingView | null;
  onSubmit: () => void;
  t: Translate;
}) {
  const videos = detail ? resolveVideos(detail) : [];
  const track = trackLabel(detail?.feedback_track, t);
  const outsideTop3 = Boolean(detail?.own_outside_top3 || ranking?.own_outside_top3);
  const topEntries = (ranking?.entries ?? []).filter((e) => e.rank <= 3);
  const submitLabel = saving ? t("entregando") : detail ? t("actualizarEntrega") : t("entregarPieza");

  return (
    <>
      <label className="block text-sm font-medium" htmlFor={`pieza-${assignmentId}`}>
        {t("tuPieza")}
      </label>
      <Textarea
        id={`pieza-${assignmentId}`}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={8}
        disabled={!enrolled || saving}
        placeholder={t("piezaPlaceholder")}
      />
      {!enrolled ? <p className="text-sm text-muted-foreground">{t("inscribeteParaEntregar")}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {success ? <p className="text-sm text-green-700 dark:text-green-400">{success}</p> : null}
      <Button onClick={onSubmit} disabled={!enrolled || saving || !content.trim()}>
        {submitLabel}
      </Button>
      {detail ? <AutoResultBlock detail={detail} track={track} t={t} /> : null}
      <StudentRankingBoard entries={topEntries} outsideTop3={outsideTop3} t={t} />
      {detail ? <CommentsBlock comments={detail.comments} t={t} /> : null}
      <VideosBlock videos={videos} comments={detail?.comments ?? []} t={t} />
    </>
  );
}

function useAssignmentCardState(courseId: string, assignmentId: string, enrolled: boolean, t: Translate) {
  const [detail, setDetail] = useState<StudentSubmissionDetail | null>(null);
  const [ranking, setRanking] = useState<RankingView | null>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchMySubmission(courseId, assignmentId)
      .then(async (data) => {
        if (cancelled || !data) {
          if (!cancelled) setDetail(null);
          return;
        }
        setDetail(data);
        setContent(data.submission.content || "");
        setRanking(await fetchRanking(courseId, assignmentId));
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, assignmentId]);

  const handleSubmit = async () => {
    if (!(content.trim() && enrolled)) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await apiClient.post(
        apiUrl(`/api/courses/${courseId}/assignments/${assignmentId}/submit`),
        { content },
      );
      if (!result.success) {
        setError(result.error || t("errorEntregar"));
        return;
      }
      const refreshed = await fetchMySubmission(courseId, assignmentId);
      if (refreshed) {
        setDetail(refreshed);
        setContent(refreshed.submission.content || "");
      }
      setRanking(await fetchRanking(courseId, assignmentId));
      setSuccess(t("entregaGuardada"));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("errorEntregar"));
    } finally {
      setSaving(false);
    }
  };

  return { detail, ranking, content, setContent, loading, saving, error, success, handleSubmit };
}

function AssignmentCard({
  courseId,
  assignment,
  enrolled,
}: {
  courseId: string;
  assignment: Assignment;
  enrolled: boolean;
}) {
  const t = useTranslations("portal.cursos");
  const state = useAssignmentCardState(courseId, assignment.id, enrolled, t);
  const track = trackLabel(state.detail?.feedback_track, t);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">{assignment.title}</CardTitle>
          <StatusBadges detail={state.detail} track={track} t={t} />
        </div>
        {assignment.description ? (
          <p className="text-sm text-muted-foreground">{assignment.description}</p>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {state.loading ? (
          <p className="text-sm text-muted-foreground">{t("cargandoPieza")}</p>
        ) : (
          <AssignmentCardBody
            assignmentId={assignment.id}
            enrolled={enrolled}
            content={state.content}
            setContent={state.setContent}
            saving={state.saving}
            error={state.error}
            success={state.success}
            detail={state.detail}
            ranking={state.ranking}
            onSubmit={() => {
              state.handleSubmit().catch(() => undefined);
            }}
            t={t}
          />
        )}
      </CardContent>
    </Card>
  );
}

export function CourseAssignmentsPanel({
  courseId,
  enrolled,
}: {
  courseId: string;
  enrolled: boolean;
}) {
  const t = useTranslations("portal.cursos");
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiClient<Assignment[]>(apiUrl(`/api/courses/${courseId}/assignments`))
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setError(result.error || t("errorCargarPiezas"));
          setAssignments([]);
          return;
        }
        setAssignments(Array.isArray(result.data) ? result.data : []);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || t("errorCargarPiezas"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, t]);

  if (loading) {
    return <p className="text-sm text-muted-foreground">{t("cargandoPiezas")}</p>;
  }
  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  if (assignments.length === 0) return null;

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-lg font-semibold">{t("piezasTitulo")}</h2>
      <p className="text-sm text-muted-foreground">{t("piezasSubtitulo")}</p>
      {assignments.map((assignment) => (
        <AssignmentCard
          key={assignment.id}
          courseId={courseId}
          assignment={assignment}
          enrolled={enrolled}
        />
      ))}
    </div>
  );
}
