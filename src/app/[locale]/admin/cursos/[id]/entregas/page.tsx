"use client";

import type { SortingState } from "@tanstack/react-table";
import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/app/auth/useAuth";
import { StudentAvatar } from "@/components/courses/StudentAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRouter } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";
import {
  createEntregaColumns,
  formatAverage,
  trackBadgeLabel,
  type FeedbackTrack,
  type SubmissionListItem,
} from "./columns";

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

function sortValue(item: SubmissionListItem, id: string): string | number {
  if (id === "student_display_name") return item.student_display_name;
  if (id === "assignment_title") return item.assignment_title;
  if (id === "status") return item.status;
  if (id === "submitted_at") return item.submitted_at;
  if (id === "weighted_average") {
    return item.weighted_average == null || Number.isNaN(item.weighted_average)
      ? Number.NEGATIVE_INFINITY
      : item.weighted_average;
  }
  return "";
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
  const locale = useLocale();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;

  const [items, setItems] = useState<SubmissionListItem[]>([]);
  const [rankings, setRankings] = useState<AssignmentRanking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "submitted_at", desc: true }]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => createEntregaColumns(t, locale, courseId), [t, locale, courseId]);

  const sorted = useMemo(() => {
    if (sorting.length === 0) return items;
    const { id, desc } = sorting[0];
    return [...items].sort((a, b) => {
      const av = sortValue(a, id);
      const bv = sortValue(b, id);
      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv), locale, {
          numeric: true,
          sensitivity: "base",
        });
      }
      return desc ? -cmp : cmp;
    });
  }, [items, sorting, locale]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const safePage = Math.min(page, totalPages);
  const pageData = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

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

      <div data-testid="entregas-data-table">
        <DataTable
          columns={columns}
          data={pageData}
          total={total}
          page={safePage}
          pageSize={pageSize}
          totalPages={totalPages}
          isLoading={isLoading}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          onSortingChange={(next) => {
            setSorting(next);
            setPage(1);
          }}
          sorting={sorting}
          emptyMessage={t("sinEntregas")}
        />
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
                              <StudentAvatar
                                name={entry.student_display_name}
                                email={entry.student_email}
                                src={entry.student_avatar_url}
                              />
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
