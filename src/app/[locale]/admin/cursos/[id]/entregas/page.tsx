"use client";

import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/app/auth/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link, useRouter } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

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
}

function normalizeList(payload: unknown): SubmissionListItem[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)) {
    return (payload as { data: SubmissionListItem[] }).data;
  }
  return [];
}

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 4 }).map((_, j) => (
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
}: {
  items: SubmissionListItem[];
  courseId: string;
  openLabel: string;
}) {
  return (
    <>
      {items.map((row) => (
        <TableRow key={row.id}>
          <TableCell className="font-medium">
            <div>{row.student_display_name}</div>
            <div className="text-xs text-muted-foreground">{row.student_email}</div>
          </TableCell>
          <TableCell>{row.assignment_title}</TableCell>
          <TableCell>
            <div className="flex flex-col gap-1">
              <Badge variant="secondary">{row.status}</Badge>
              {row.evaluation_status ? (
                <Badge variant={row.evaluation_status === "evaluated" ? "default" : "outline"}>
                  {row.evaluation_status === "evaluated" ? "evaluada" : "pendiente de evaluar"}
                </Badge>
              ) : null}
            </div>
          </TableCell>
          <TableCell className="text-right">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/admin/cursos/${courseId}/entregas/${row.id}`}>{openLabel}</Link>
            </Button>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function tableBody(
  isLoading: boolean,
  items: SubmissionListItem[],
  courseId: string,
  emptyLabel: string,
  openLabel: string,
): ReactNode {
  if (isLoading) return <LoadingRows />;
  if (items.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
          {emptyLabel}
        </TableCell>
      </TableRow>
    );
  }
  return <SubmissionRows items={items} courseId={courseId} openLabel={openLabel} />;
}

export default function CursoEntregasPage() {
  const t = useTranslations("admin.cursos");
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;

  const [items, setItems] = useState<SubmissionListItem[]>([]);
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
    setItems(normalizeList(result.data));
    setIsLoading(false);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadSubmissions().catch((err: unknown) => {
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
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody(isLoading, items, courseId, t("sinEntregas"), t("abrirEntrega"))}</TableBody>
        </Table>
      </div>
    </div>
  );
}
