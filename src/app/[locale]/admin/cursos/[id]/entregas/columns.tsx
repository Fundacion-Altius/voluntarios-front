"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { useTranslations } from "next-intl";
import { StudentAvatar } from "@/components/courses/StudentAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export type FeedbackTrack = "live_viernes" | "async_eligible";

export interface SubmissionListItem {
  id: string;
  assignment_id: string;
  assignment_title: string;
  user_id: string;
  student_display_name: string;
  student_email: string;
  student_avatar_url?: string | null;
  status: string;
  evaluation_status?: "pending_evaluation" | "evaluated";
  submitted_at: string;
  rank?: number | null;
  weighted_average?: number | null;
  feedback_track?: FeedbackTrack | null;
  score_source?: string | null;
}

type TFn = ReturnType<typeof useTranslations>;

export function trackBadgeLabel(track: FeedbackTrack | null | undefined, t: TFn): string | null {
  if (track === "live_viernes") return t("liveViernes");
  if (track === "async_eligible") return t("asyncElegible");
  return null;
}

export function formatAverage(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

export function formatSubmittedAt(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function createEntregaColumns(
  t: TFn,
  locale: string,
  courseId: string,
): ColumnDef<SubmissionListItem>[] {
  return [
    {
      id: "student_display_name",
      accessorKey: "student_display_name",
      header: t("estudiante"),
      enableSorting: true,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <StudentAvatar
            name={row.original.student_display_name}
            email={row.original.student_email}
            src={row.original.student_avatar_url}
          />
          <div className="min-w-0">
            <div className="font-medium">{row.original.student_display_name}</div>
            <div className="text-xs text-muted-foreground">{row.original.student_email}</div>
          </div>
        </div>
      ),
    },
    {
      id: "assignment_title",
      accessorKey: "assignment_title",
      header: t("pieza"),
      enableSorting: true,
    },
    {
      id: "status",
      accessorKey: "status",
      header: t("estado"),
      enableSorting: true,
      cell: ({ row }) => {
        const track = trackBadgeLabel(row.original.feedback_track, t);
        return (
          <div className="flex flex-col gap-1">
            <Badge variant="secondary">{row.original.status}</Badge>
            {row.original.rank != null ? (
              <Badge variant="outline" data-testid="list-rank">
                {t("rank")} #{row.original.rank}
              </Badge>
            ) : null}
            {track ? (
              <Badge variant="outline" data-testid="list-track">
                {track}
              </Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "weighted_average",
      accessorKey: "weighted_average",
      header: t("mediaPonderada"),
      enableSorting: true,
      sortingFn: (a, b) => {
        const av = a.original.weighted_average;
        const bv = b.original.weighted_average;
        if (av == null && bv == null) return 0;
        if (av == null) return -1;
        if (bv == null) return 1;
        return av - bv;
      },
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          {formatAverage(row.original.weighted_average)}
        </span>
      ),
    },
    {
      id: "submitted_at",
      accessorKey: "submitted_at",
      header: t("fechaEntrega"),
      enableSorting: true,
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground" data-testid="list-submitted-at">
          {formatSubmittedAt(row.original.submitted_at, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{t("abrirEntrega")}</span>,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="text-right">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/admin/cursos/${courseId}/entregas/${row.original.id}`}>{t("abrirEntrega")}</Link>
          </Button>
        </div>
      ),
    },
  ];
}
