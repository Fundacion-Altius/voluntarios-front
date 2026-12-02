"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiClient, apiUrl } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Assignment {
  id: string;
  title: string;
  description: string | null;
}

interface StudentSubmissionDetail {
  submission: {
    id: string;
    content: string;
    status: string;
    submitted_at: string;
  };
  assignment: { id: string; title: string };
  comments: Array<{ id: string; body: string; created_at: string }>;
  feedback_video: { url: string; mime: string } | null;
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
  const [detail, setDetail] = useState<StudentSubmissionDetail | null>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiClient<StudentSubmissionDetail>(
      apiUrl(`/api/courses/${courseId}/assignments/${assignment.id}/my-submission`),
    )
      .then((result) => {
        if (cancelled) return;
        if (result.success && result.data) {
          setDetail(result.data);
          setContent(result.data.submission.content || "");
        } else {
          setDetail(null);
        }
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
  }, [courseId, assignment.id]);

  const handleSubmit = async () => {
    if (!content.trim() || !enrolled) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await apiClient.post(
        apiUrl(`/api/courses/${courseId}/assignments/${assignment.id}/submit`),
        { content },
      );
      if (!result.success) {
        setError(result.error || t("errorEntregar"));
        return;
      }
      const refreshed = await apiClient<StudentSubmissionDetail>(
        apiUrl(`/api/courses/${courseId}/assignments/${assignment.id}/my-submission`),
      );
      if (refreshed.success && refreshed.data) {
        setDetail(refreshed.data);
        setContent(refreshed.data.submission.content || "");
      }
      setSuccess(t("entregaGuardada"));
    } catch (e: any) {
      setError(e.message || t("errorEntregar"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">{assignment.title}</CardTitle>
          {detail?.submission.status === "submitted" && (
            <Badge variant="secondary">{t("estadoEntregada")}</Badge>
          )}
        </div>
        {assignment.description && (
          <p className="text-sm text-muted-foreground">{assignment.description}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p className="text-sm text-muted-foreground">{t("cargandoPieza")}</p>
        ) : (
          <>
            <label className="block text-sm font-medium" htmlFor={`pieza-${assignment.id}`}>
              {t("tuPieza")}
            </label>
            <Textarea
              id={`pieza-${assignment.id}`}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              disabled={!enrolled || saving}
              placeholder={t("piezaPlaceholder")}
            />
            {!enrolled && (
              <p className="text-sm text-muted-foreground">{t("inscribeteParaEntregar")}</p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
            {success && <p className="text-sm text-green-700 dark:text-green-400">{success}</p>}
            <Button onClick={handleSubmit} disabled={!enrolled || saving || !content.trim()}>
              {saving ? t("entregando") : detail ? t("actualizarEntrega") : t("entregarPieza")}
            </Button>

            {detail && detail.comments.length > 0 && (
              <div className="space-y-2 border-t pt-3">
                <h3 className="text-sm font-medium">{t("comentarioTA")}</h3>
                {detail.comments.map((c) => (
                  <p key={c.id} className="rounded-md bg-muted/50 p-3 text-sm whitespace-pre-wrap">
                    {c.body}
                  </p>
                ))}
              </div>
            )}
            {detail?.feedback_video?.url && (
              <div className="space-y-2 border-t pt-3">
                <h3 className="text-sm font-medium">{t("videoFeedback")}</h3>
                <video
                  key={detail.feedback_video.url}
                  controls
                  className="w-full max-w-lg rounded-md"
                  data-testid="feedback-video-player"
                >
                  <source
                    src={apiUrl(detail.feedback_video.url)}
                    type={detail.feedback_video.mime || undefined}
                  />
                  <track kind="captions" />
                </video>
              </div>
            )}
          </>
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
