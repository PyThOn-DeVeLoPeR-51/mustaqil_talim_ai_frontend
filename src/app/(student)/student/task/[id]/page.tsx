"use client";
import { useI18n, translateCurrentLocale } from "@/i18n/provider";
import { useLatestRequest } from "@/lib/use-latest-request";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";

import { getStudentTaskResults } from "@/api/results";
import { DrawingAiResultDiagnostics } from "@/components/drawing-ai/result-diagnostics";
import { createSubmission } from "@/api/submissions";
import { getStudentTaskById } from "@/api/tasks";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { getFileUrl, isPdfFileUrl } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/error";
import type { ResultRead, TaskRead } from "@/types/api";

function modeLabel(mode?: string) {
  return mode === "etalon" ? "Etalon" : "Ixtiyoriy";
}

function statusLabel(status?: string, evaluationStatus?: string | null) {
  if (evaluationStatus === "queued") return "Navbatda";
  if (evaluationStatus === "evaluating") return "AI tekshirmoqda";
  if (evaluationStatus === "evaluated" || status === "evaluated") return "Baholandi";
  if (evaluationStatus === "failed" || status === "failed") return "Xatolik";
  if (status === "pending") return "Navbatda";
  return "—";
}

function isEvaluationActive(result?: ResultRead | null) {
  if (!result) return false;
  return (
    result.evaluation_status === "queued" ||
    result.evaluation_status === "evaluating" ||
    (result.status === "pending" && !result.evaluation_status)
  );
}

function scoreText(score?: number | null) {
  return typeof score === "number" ? `${Math.round(score)}/100` : "—/100";
}

function formatDate(value?: string | null) {
  if (!value) return "—";

  try {
    return new Date(value).toLocaleString("uz-UZ", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function bestScore(results: ResultRead[]) {
  const scores = results
    .map((item) => item.total_score)
    .filter((score): score is number => typeof score === "number");

  if (!scores.length) return null;
  return Math.max(...scores);
}

function statusVariant(
  status?: string,
  evaluationStatus?: string | null
): "default" | "secondary" | "destructive" | "outline" {
  if (evaluationStatus === "evaluated" || status === "evaluated") return "default";
  if (evaluationStatus === "failed" || status === "failed") return "destructive";
  if (
    evaluationStatus === "queued" ||
    evaluationStatus === "evaluating" ||
    status === "pending"
  ) {
    return "secondary";
  }
  return "outline";
}


function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function getResultReferencePath(result: ResultRead | null, task: TaskRead | null) {
  const json = asRecord(result?.ai_json_result) ?? {};
  const meta = asRecord(json.drawing_ai_v2) ?? {};

  return (
    asString(task?.reference_file_url) ??
    asString(task?.reference_file_path) ??
    asString(json.reference_file) ??
    asString(json.reference_file_path) ??
    asString(json.reference_path) ??
    asString(meta.reference_file)
  );
}

function PreviewBox({
  title,
  url,
  openUrl,
  hint,
}: {
  title: string;
  url?: string | null;
  openUrl?: string | null;
  hint: string;
}) {
  const { t } = useI18n();
  const finalUrl = getFileUrl(url);
  const finalOpenUrl = getFileUrl(openUrl ?? url);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-medium">{t(title)}</div>

        <Badge variant="outline" className="text-xs">
          {finalUrl ? t("Mavjud") : t("Yo‘q")}
        </Badge>
      </div>

      {finalUrl ? (
        <div className="overflow-hidden rounded-xl border bg-muted/30">
          {isPdfFileUrl(finalUrl) ? (
            <iframe
              src={finalUrl}
              className="h-[520px] w-full"
              title={t(title)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={finalUrl}
              alt={t(title)}
              className="max-h-[520px] w-full object-contain"
            />
          )}
        </div>
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-xl border bg-muted/30 text-sm text-muted-foreground">
          {t(hint)}
        </div>
      )}

      {finalOpenUrl ? (
        <a
          href={finalOpenUrl}
          target="_blank"
          rel="noreferrer"
          className="text-xs text-blue-600 hover:underline"
        >{t("Asl faylni yangi oynada ochish")}
        </a>
      ) : null}
    </div>
  );
}

export default function StudentTaskDetailPage() {
  const params = useParams<{ id: string }>();
  // Each task gets its own upload, attempt-selection and request lifecycle.
  return <StudentTaskDetail key={params.id} taskId={Number(params.id)} />;
}

function StudentTaskDetail({ taskId }: { taskId: number }) {
  const { t } = useI18n();

  const [task, setTask] = useState<TaskRead | null>(null);
  const [results, setResults] = useState<ResultRead[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const sortedResults = useMemo(
    () => [...results].sort((a, b) => a.attempt_number - b.attempt_number),
    [results]
  );

  const hasActiveEvaluation = useMemo(
    () => sortedResults.some((result) => isEvaluationActive(result)),
    [sortedResults]
  );

  const nextAttempt: 1 | 2 | null = useMemo(() => {
    const used = new Set(sortedResults.map((result) => result.attempt_number));
    if (!used.has(1)) return 1;
    if (!used.has(2)) return 2;
    return null;
  }, [sortedResults]);

  const lastResult = sortedResults.length ? sortedResults[sortedResults.length - 1] : null;
  const activeResult =
    sortedResults.find((result) => result.attempt_number === activeAttempt) ?? lastResult;
  const best = bestScore(sortedResults);
  const progress = Math.min(100, sortedResults.length * 50);
  const firstScore = sortedResults.find((item) => item.attempt_number === 1)?.total_score;
  const secondScore = sortedResults.find((item) => item.attempt_number === 2)?.total_score;
  const diff = typeof firstScore === "number" && typeof secondScore === "number" ? Math.round(secondScore - firstScore) : null;
  const attemptsExhausted = nextAttempt === null;
  const referencePathForStudent = attemptsExhausted && task?.mode === "etalon"
    ? getResultReferencePath(activeResult, task)
    : null;
  const referenceUrlForStudent = getFileUrl(referencePathForStudent);

  const beginRequest = useLatestRequest();
  const fetchTaskDetail = useCallback(() => {
    const isCurrent = beginRequest();
    return Promise.all([
      getStudentTaskById(taskId),
      getStudentTaskResults(taskId),
    ]).then(([taskData, resultRows]) => {
      if (!isCurrent()) return;

      setTask(taskData);
      setResults(resultRows);

      if (resultRows.length) {
        const latest = [...resultRows].sort((a, b) => b.attempt_number - a.attempt_number)[0];
        setActiveAttempt(latest.attempt_number);
      }
    }).catch((error) => {
      if (!isCurrent()) return;
      console.error(error);
      toast.error(translateCurrentLocale("Topshiriq ma’lumotlarini yuklashda xatolik"));
    }).finally(() => {
      if (isCurrent()) setLoading(false);
    });
  }, [beginRequest, taskId]);

  // A user-initiated refresh may update loading state before the network call.
  async function reload() {
    setLoading(true);
    await fetchTaskDetail();
  }

  useEffect(() => {
    void fetchTaskDetail();
  }, [fetchTaskDetail]);

  useEffect(() => {
    if (loading || !hasActiveEvaluation) return;

    let cancelled = false;
    let polling = false;

    async function pollEvaluation() {
      if (polling || cancelled) return;
      polling = true;
      try {
        const rows: ResultRead[] = await getStudentTaskResults(taskId);
        if (cancelled) return;

        setResults(rows);

        const stillActive = rows.some((row) => isEvaluationActive(row));
        if (!stillActive) {
          const refreshedTask = await getStudentTaskById(taskId);
          if (!cancelled) {
            setTask(refreshedTask);
          }
        }
      } catch (error) {
        // Pollingdagi vaqtinchalik network xatosi submissionni buzmaydi.
        console.error("Drawing AI polling error", error);
      } finally {
        polling = false;
      }
    }

    const timer = window.setInterval(pollEvaluation, 10_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hasActiveEvaluation, taskId, loading]);

  async function doUpload() {
    if (!selectedFile || !nextAttempt) return;

    try {
      setUploading(true);
      const result = await createSubmission({
        task_id: taskId,
        drawing_file: selectedFile,
      });

      toast.success(
        t("Chizma qabul qilindi. {0}-urinish AI baholash navbatiga qo‘yildi.", result.attempt_number)
      );
      setSelectedFile(null);
      setActiveAttempt(result.attempt_number);
      await reload();
    } catch (error: unknown) {
      console.error(error);
      toast.error(t(getApiErrorMessage(error, "Chizmani yuklashda xatolik")));
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title={t("Topshiriq")} subtitle={t("Yuklanmoqda...")} />
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">{t("Yuklanmoqda...")}</CardContent>
        </Card>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="space-y-5">
        <PageHeader title={t("Topshiriq topilmadi")} subtitle={t("Bu topshiriq sizga biriktirilmagan bo‘lishi mumkin.")} />
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">{t("Topshiriq topilmadi.")}</CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={task.title}
        literalTitle
        subtitle={task.description || t("Izoh yo‘q")}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{t(modeLabel(task.mode))}</Badge>
            <Badge variant="secondary">{t("Urinish:")} {" "} {sortedResults.length}/2</Badge>
            <Button variant="outline" onClick={reload} disabled={loading || uploading}>{t("Yangilash")}
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">{t("Urinish holati")}</div>
            <div className="mt-1 text-2xl font-bold">{sortedResults.length}/2</div>
            <Progress value={progress} className="mt-3" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">{t("Eng yaxshi ball")}</div>
            <div className="mt-1 text-2xl font-bold">{scoreText(best)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">{t("Oxirgi status")}</div>
            <div className="mt-2">
              <Badge variant={statusVariant(lastResult?.status, lastResult?.evaluation_status)}>{t(statusLabel(lastResult?.status, lastResult?.evaluation_status))}</Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">{t("2-urinish farqi")}</div>
            <div className="mt-1 text-2xl font-bold">
              {diff === null ? "—" : diff > 0 ? `+${diff}` : diff}
            </div>
          </CardContent>
        </Card>
      </div>

      {task.instruction_file_url || task.instruction_file_path ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Topshiriq izoh fayli")}</CardTitle>
          </CardHeader>
          <CardContent>
            <PreviewBox
              title={t("O‘qituvchi biriktirgan ko‘rsatma fayli")}
              url={task.instruction_file_url ?? task.instruction_file_path}
              hint={t("Bu topshiriqqa qo‘shimcha ko‘rsatma fayli biriktirilmagan.")}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Chizma yuklash")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasActiveEvaluation ? (
            <div className="rounded-xl border bg-muted/20 p-4 text-sm text-muted-foreground">{t("Avvalgi chizma qabul qilindi va AI baholash navbatida. Natija tayyor bo‘lgach sahifa avtomatik yangilanadi. Shu vaqt ichida keyingi urinishni yuborish bloklangan.")}
            </div>
          ) : nextAttempt ? (
            <>
              <div className="rounded-xl border bg-muted/20 p-4 text-sm text-muted-foreground">{t("Sizda")} {" "} <span className="font-semibold text-foreground">{nextAttempt}{t("-urinish")}</span>{t("mavjud.")}
                {task.mode === "etalon" ? t(" AI etalon chizma bilan taqqoslaydi.") : t(" AI ixtiyoriy rejim bo‘yicha baholaydi.")}
              </div>

              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
              />

              {selectedFile ? (
                <div className="rounded-lg border bg-background p-3 text-sm">
                  <div className="font-medium">{t("Tanlangan fayl")}</div>
                  <div className="text-muted-foreground">
                    {selectedFile.name} · {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button onClick={doUpload} disabled={!selectedFile || uploading}>
                  {uploading ? t("Yuklanmoqda...") : t("Yuklash va AI navbatiga qo‘yish")}
                </Button>
                <Button variant="outline" onClick={() => setSelectedFile(null)} disabled={uploading}>{t("Bekor")}
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-xl border bg-muted/20 p-4 text-sm text-muted-foreground">{t("Siz 2 ta urinishni yakunlagansiz. Limit tugagan.")}
            </div>
          )}
        </CardContent>
      </Card>

      {referenceUrlForStudent ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Etalon chizma")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border bg-muted/20 p-4 text-sm text-muted-foreground">{t("2 ta urinish yakunlangani uchun etalon chizmani alohida oynada ko‘rishingiz mumkin.")}
            </div>
            <Button asChild variant="outline">
              <a href={referenceUrlForStudent} target="_blank" rel="noreferrer">{t("Etalon chizmani alohida oynada ochish")}
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {sortedResults.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base">{t("Natija tafsilotlari")}</CardTitle>
              <div className="flex flex-wrap gap-2">
                {sortedResults.map((result) => (
                  <Button
                    key={result.id}
                    variant={activeResult?.id === result.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveAttempt(result.attempt_number)}
                  >
                    {result.attempt_number}{t("-urinish ·")} {" "} {scoreText(result.total_score)}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusVariant(activeResult?.status, activeResult?.evaluation_status)}>{t("Status:")} {" "} {t(statusLabel(activeResult?.status, activeResult?.evaluation_status))}
              </Badge>
              <Badge variant="secondary">{t("Ball:")} {" "} {scoreText(activeResult?.total_score)}</Badge>
              <Badge variant="outline">{t("Sana:")} {" "} {formatDate(activeResult?.created_at)}</Badge>
            </div>

            <DrawingAiResultDiagnostics result={activeResult} task={task} showReferencePreview={false} />

            <Separator />

            <div className="space-y-4">
              <div className="text-sm font-medium">{t("Urinishlar taqqoslanishi")}</div>
              <div className="grid gap-3 md:grid-cols-2">
                {sortedResults.map((result) => (
                  <div key={result.id} className="rounded-xl border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold">{result.attempt_number}{t("-urinish")}</div>
                      <Badge variant={statusVariant(result.status, result.evaluation_status)}>{t(statusLabel(result.status, result.evaluation_status))}</Badge>
                    </div>
                    <div className="mt-3 text-3xl font-bold">{scoreText(result.total_score)}</div>
                    <div className="mt-2 text-xs text-muted-foreground">{formatDate(result.created_at)}</div>
                    <Button
                      className="mt-4 w-full"
                      variant={activeResult?.id === result.id ? "default" : "outline"}
                      onClick={() => setActiveAttempt(result.attempt_number)}
                    >{t("Shu urinishni ko‘rish")}
                    </Button>
                  </div>
                ))}
              </div>

              {diff !== null ? (
                <div className="rounded-xl border bg-muted/20 p-4 text-sm">
                  <span className="font-medium">{t("1-urinishdan 2-urinishga o‘zgarish:")}</span>{" "}
                  <span className={diff >= 0 ? "font-bold text-green-700" : "font-bold text-destructive"}>
                    {diff > 0 ? `+${diff}` : diff}{t("ball")}
                  </span>
                </div>
              ) : null}
            </div>

            <Separator />
            <div className="text-xs text-muted-foreground">{t("Eslatma: AI bahosi yordamchi baholash vositasi hisoblanadi. Yakuniy qarorni ustoz tekshirishi mumkin.")}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
