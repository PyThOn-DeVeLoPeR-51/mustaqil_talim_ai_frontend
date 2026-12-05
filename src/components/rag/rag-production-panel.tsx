"use client";
import { useI18n, translateCurrentLocale } from "@/i18n/provider";
import { useLatestRequest } from "@/lib/use-latest-request";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock3, HardDrive, Loader2, RefreshCcw, RotateCcw, ServerCog } from "lucide-react";
import { toast } from "sonner";

import { getRAGJobs, getRAGMonitoringSummary, retryRAGJob } from "@/api/rag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getApiErrorMessage } from "@/lib/error";
import type { RAGMonitoringSummary, RAGProcessingJob } from "@/types/rag";

function formatBytes(value?: number | null) {
  if (!value) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** index;
  return `${amount >= 10 || index === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[index]}`;
}

function jobLabel(job: RAGProcessingJob, t: ReturnType<typeof useI18n>["t"]) {
  const action = job.job_type === "ingest" ? "Yuklash va chunklash" : job.job_type === "embed" ? "Embedding" : "Qayta ishlash";
  return t("{0} · Hujjat #{1}", t(action), job.document_id);
}

function statusBadge(status: RAGProcessingJob["status"], t: ReturnType<typeof useI18n>["t"]) {
  if (status === "succeeded") return <Badge className="bg-emerald-600 hover:bg-emerald-600">{t("Tayyor")}</Badge>;
  if (status === "failed") return <Badge variant="destructive">{t("Xatolik")}</Badge>;
  if (status === "running") return <Badge variant="secondary">{t("Bajarilmoqda")}</Badge>;
  if (status === "pending") return <Badge variant="outline">{t("Navbatda")}</Badge>;
  return <Badge variant="outline">{t("Bekor qilingan")}</Badge>;
}

export function RAGProductionPanel({ refreshKey, onCompleted }: { refreshKey?: number; onCompleted?: () => void }) {
  const { t } = useI18n();
  const [jobs, setJobs] = useState<RAGProcessingJob[]>([]);
  const [summary, setSummary] = useState<RAGMonitoringSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const onCompletedRef = useRef(onCompleted);
  const previousJobStatusesRef = useRef<Map<number, RAGProcessingJob["status"]>>(new Map());
  const hasLoadedJobsRef = useRef(false);
  const loadInFlightRef = useRef(false);

  useEffect(() => {
    onCompletedRef.current = onCompleted;
  }, [onCompleted]);

  const beginRequest = useLatestRequest();
  const fetchJobs = useCallback((quiet = false, forceRefresh = false) => {
    // Polls must not overlap. A deliberate refresh may supersede an older request.
    if (quiet && !forceRefresh && loadInFlightRef.current) return Promise.resolve();
    loadInFlightRef.current = true;
    const isCurrent = beginRequest();

    return Promise.all([
      getRAGJobs({ limit: 20 }),
      getRAGMonitoringSummary(),
    ]).then(([jobRows, monitor]) => {

      if (!isCurrent()) return;

      const previousStatuses = previousJobStatusesRef.current;
      const terminalStatuses = new Set<RAGProcessingJob["status"]>([
        "succeeded",
        "failed",
        "cancelled",
      ]);
      const hasNewlyCompletedJob = hasLoadedJobsRef.current && jobRows.some((job) => {
        if (!terminalStatuses.has(job.status)) return false;
        const previousStatus = previousStatuses.get(job.id);
        return previousStatus === undefined || !terminalStatuses.has(previousStatus);
      });

      previousJobStatusesRef.current = new Map(
        jobRows.map((job) => [job.id, job.status])
      );
      hasLoadedJobsRef.current = true;

      setJobs(jobRows);
      setSummary(monitor);

      if (hasNewlyCompletedJob) {
        onCompletedRef.current?.();
      }
    }).catch((error) => {
      if (isCurrent() && !quiet) {
        toast.error(translateCurrentLocale(getApiErrorMessage(error, "RAG monitoring ma’lumotlari yuklanmadi.")));
      }
    }).finally(() => {
      if (isCurrent()) {
        setLoading(false);
        loadInFlightRef.current = false;
      }
    });
  }, [beginRequest]);

  async function load() {
    setLoading(true);
    await fetchJobs();
  }

  useEffect(() => { void fetchJobs(); }, [fetchJobs, refreshKey]);

  useEffect(() => {
    const hasActive = jobs.some((job) => job.status === "pending" || job.status === "running");
    if (!hasActive) return;
    const timer = window.setInterval(() => void fetchJobs(true), 2000);
    return () => window.clearInterval(timer);
  }, [jobs, fetchJobs]);

  async function retry(job: RAGProcessingJob) {
    try {
      setRetryingId(job.id);
      await retryRAGJob(job.id);
      toast.success(t("Job qayta navbatga qo‘yildi."));
      await fetchJobs(true, true);
    } catch (error) {
      toast.error(t(getApiErrorMessage(error, "Jobni qayta boshlashning imkoni bo‘lmadi.")));
    } finally {
      setRetryingId(null);
    }
  }

  const activeJobs = jobs.filter((job) => job.status === "pending" || job.status === "running");
  const recentJobs = jobs.slice(0, 8);
  const usage = summary?.storage.usage_percent ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between"><p className="text-sm font-medium">{t("Storage kvotasi")}</p><HardDrive className="h-4 w-4 text-muted-foreground" /></div>
            <p className="mt-2 text-2xl font-semibold">{formatBytes(summary?.storage.used_bytes)}</p>
            <p className="text-xs text-muted-foreground">{summary?.storage.limit_bytes ? t("{0} limit", formatBytes(summary.storage.limit_bytes)) : t("Limitsiz")}</p>
            <Progress className="mt-3" value={Math.min(usage, 100)} />
            <p className="mt-1 text-right text-xs text-muted-foreground">{usage.toFixed(2)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between"><p className="text-sm font-medium">{t("Background worker")}</p><ServerCog className="h-4 w-4 text-muted-foreground" /></div>
            <p className="mt-2 text-2xl font-semibold">{summary?.worker_enabled ? t("Faol") : t("O‘chiq")}</p>
            <p className="text-xs text-muted-foreground">{t("Tekshiruv oralig‘i: {0} soniya", summary?.worker_poll_seconds ?? "—")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between"><p className="text-sm font-medium">{t("Joblar")}</p><Clock3 className="h-4 w-4 text-muted-foreground" /></div>
            <p className="mt-2 text-2xl font-semibold">{t("Faol: {0} ta", activeJobs.length)}</p>
            <p className="text-xs text-muted-foreground">{t("Muvaffaqiyatli: {0} · Xato: {1}", summary?.jobs_by_status.succeeded ?? 0, summary?.jobs_by_status.failed ?? 0)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div><CardTitle className="text-base">{t("Background jarayonlar")}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{t("Yuklash, chunklash va embedding holatini real vaqtda kuzating.")}</p></div>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>{loading ? <Loader2 className="animate-spin" /> : <RefreshCcw />}{t("Yangilash")}</Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading && !jobs.length ? <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div> : recentJobs.length ? recentJobs.map((job) => (
            <div key={job.id} className="rounded-xl border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {job.status === "succeeded" ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : job.status === "failed" ? <AlertCircle className="h-4 w-4 text-destructive" /> : <Loader2 className={`h-4 w-4 ${job.status === "running" ? "animate-spin" : ""}`} />}
                  <span className="text-sm font-medium">{jobLabel(job, t)}</span>
                </div>
                <div className="flex items-center gap-2">{statusBadge(job.status, t)}<span className="text-xs text-muted-foreground">{t("Urinish")} {" "} {job.attempts}/{job.max_attempts}</span></div>
              </div>
              <div className="mt-3 flex items-center gap-3"><Progress value={job.progress_percent} /><span className="w-10 text-right text-xs text-muted-foreground">{job.progress_percent}%</span></div>
              {job.error_message ? <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">{job.error_message}</div> : null}
              {job.status === "failed" ? <div className="mt-3 flex justify-end"><Button size="sm" variant="outline" onClick={() => void retry(job)} disabled={retryingId === job.id}>{retryingId === job.id ? <Loader2 className="animate-spin" /> : <RotateCcw />}{t("Qayta urinish")}</Button></div> : null}
            </div>
          )) : <p className="py-8 text-center text-sm text-muted-foreground">{t("Hozircha background joblar yo‘q.")}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
