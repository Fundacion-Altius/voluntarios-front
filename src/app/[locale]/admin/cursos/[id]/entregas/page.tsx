"use client";

import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/app/auth/useAuth";
import { StudentAvatar } from "@/components/courses/StudentAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link, useRouter } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

type FeedbackTrack = "live_viernes" | "async_eligible";

interface SubmissionListItem {
  id: string;
  assignment_id: string;
  assignment_title: string;
  user_id: string;
  student_display_name: string;
  student_email: string;
  status: string;
  evaluation_status?: "pending_evaluation" | "evaluated";
  submitted_at: string;
  rank?: number | null;
  weighted_average?: number | null;
  feedback_track?: FeedbackTrack | null;
  score_source?: string | null;
}

interface RankingEntry {
  rank: number;
  submission_id: string;
  user_id: string;
  student_display_name: string;
  student_email: string;
  weighted_average: number;
  feedback_track: FeedbackTrack;
}

interface RankingView {
  assignment_id: string;
  entries: RankingEntry[];
}

interface AssignmentRanking {
  assignmentId: string;
  title: string;
  entries: RankingEntry[];
}

function normalizeList(payload: unknown): SubmissionListItem[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)) {
    return (payload as { data: SubmissionListItem[] }).data;
  }
  return [];
}

function trackBadgeLabel(track: FeedbackTrack | null | undefined, t: (key: string) => string): string | null {
  if (track === "live_viernes") return t("liveViernes");
  if (track === "async_eligible") return t("asyncElegible");
  return null;
}

function formatAverage(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 5 }).map((_, j) => (
            <TableCell key={j}>
              <Skeleton className="h-4 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

function SubmissionRows({
  items,
  courseId,
  openLabel,
  t,
}: {
  items: SubmissionListItem[];
  courseId: string;
  openLabel: string;
  t: (key: string) => string;
}) {
  return (
    <>
      {items.map((row) => {
        const track = trackBadgeLabel(row.feedback_track, t);
        return (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              <div className="flex items-center gap-3">
                <StudentAvatar name={row.student_display_name} email={row.student_email} />
                <div className="min-w-0">
                  <div>{row.student_display_name}</div>
                  <div className="text-xs text-muted-foreground">{row.student_email}</div>
                </div>
              </div>
            </TableCell>
            <TableCell>{row.assignment_title}</TableCell>
            <TableCell>
              <div className="flex flex-col gap-1">
                <Badge variant="secondary">{row.status}</Badge>
                {row.rank != null ? (
                  <Badge variant="outline" data-testid="list-rank">
                    {t("rank")} #{row.rank}
                  </Badge>
                ) : null}
                {track ? (
                  <Badge variant="outline" data-testid="list-track">
                    {track}
                  </Badge>
                ) : null}
              </div>
            </TableCell>
            <TableCell className="text-muted-foreground">{formatAverage(row.weighted_average)}</TableCell>
            <TableCell className="text-right">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/cursos/${courseId}/entregas/${row.id}`}>{openLabel}</Link>
              </Button>
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}

function tableBody(opts: {
  isLoading: boolean;
  items: SubmissionListItem[];
  courseId: string;
  emptyLabel: string;
  openLabel: string;
  t: (key: string) => string;
}): ReactNode {
  if (opts.isLoading) return <LoadingRows />;
  if (opts.items.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
          {opts.emptyLabel}
        </TableCell>
      </TableRow>
    );
  }
  return (
    <SubmissionRows items={opts.items} courseId={opts.courseId} openLabel={opts.openLabel} t={opts.t} />
  );
}

async function loadRankingsForStaff(
  courseId: string,
  items: SubmissionListItem[],
): Promise<AssignmentRanking[]> {
  const byAssignment = new Map<string, string>();
  for (const item of items) {
    if (!byAssignment.has(item.assignment_id)) {
      byAssignment.set(item.assignment_id, item.assignment_title);
    }
  }

  const rankings: AssignmentRanking[] = [];
  const pairs = Array.from(byAssignment.entries());
  for (const [assignmentId, title] of pairs) {
    const result = await apiClient<RankingView>(
      apiUrl(`/api/courses/${courseId}/assignments/${assignmentId}/ranking`),
    );
    if (!result.success || !result.data) continue;
    rankings.push({
      assignmentId,
      title,
      entries: Array.isArray(result.data.entries) ? result.data.entries : [],
    });
  }
  return rankings;
}

export default function CursoEntregasPage() {
  const t = useTranslations("admin.cursos");
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;

  const [items, setItems] = useState<SubmissionListItem[]>([]);
  const [rankings, setRankings] = useState<AssignmentRanking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSubmissions = async () => {
    setIsLoading(true);
    setError("");
    const result = await apiClient<unknown>(apiUrl(`/api/courses/${courseId}/submissions`));
    if (!result.success) {
      setError(result.error || t("errorCargarEntregas"));
      setIsLoading(false);
      return;
    }
    const list = normalizeList(result.data);
    setItems(list);
    try {
      setRankings(await loadRankingsForStaff(courseId, list));
    } catch {
      setRankings([]);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    loadSubmissions().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : t("errorCargarEntregas"));
      setIsLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, courseId]);

  if (authLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => router.push(`/admin/cursos/${courseId}`)}>
          <ArrowLeft className="mr-2 size-4" />
          {t("volverCurso")}
        </Button>
      </div>

      <h2 className="mb-4 text-xl font-semibold">{t("entregas")}</h2>

      {error ? <div className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div> : null}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("estudiante")}</TableHead>
              <TableHead>{t("pieza")}</TableHead>
              <TableHead>{t("estado")}</TableHead>
              <TableHead>{t("mediaPonderada")}</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableBody({
              isLoading,
              items,
              courseId,
              emptyLabel: t("sinEntregas"),
              openLabel: t("abrirEntrega"),
              t,
            })}
          </TableBody>
        </Table>
      </div>

      {!isLoading && rankings.length > 0 ? (
        <div className="mt-8 space-y-6" data-testid="staff-ranking">
          <h3 className="text-lg font-semibold">{t("ranking")}</h3>
          {rankings.map((board) => (
            <div key={board.assignmentId} className="space-y-2">
              <h4 className="text-sm font-medium text-muted-foreground">{board.title}</h4>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("rank")}</TableHead>
                      <TableHead>{t("estudiante")}</TableHead>
                      <TableHead>{t("mediaPonderada")}</TableHead>
                      <TableHead>{t("estado")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {board.entries.map((entry) => {
                      const track = trackBadgeLabel(entry.feedback_track, t);
                      return (
                        <TableRow key={entry.submission_id}>
                          <TableCell>#{entry.rank}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <StudentAvatar name={entry.student_display_name} email={entry.student_email} />
                              <div className="min-w-0">
                                <div className="font-medium">{entry.student_display_name}</div>
                                <div className="text-xs text-muted-foreground">{entry.student_email}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{formatAverage(entry.weighted_average)}</TableCell>
                          <TableCell>{track ? <Badge variant="outline">{track}</Badge> : null}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
