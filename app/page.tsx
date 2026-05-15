"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const REPORT_PROXY_PATH = "/api/report";
const TIMEZONE_STORAGE_KEY = "schedule-report-timezone";

function getAvailableTimeZones() {
  const zones = new Set<string>();

  zones.add("UTC");

  try {
    for (const zone of Intl.supportedValuesOf("timeZone")) {
      zones.add(zone);
    }
  } catch {
    zones.add("Asia/Hong_Kong");
    zones.add("America/New_York");
    zones.add("Europe/London");
    zones.add("Asia/Tokyo");
  }

  return Array.from(zones).sort((left, right) => left.localeCompare(right));
}

function getBrowserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function formatDateInTimeZone(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;
}

function addDays(dateValue: string, daysToAdd: number) {
  const [year, month, day] = dateValue.split("-").map((value) => Number(value));
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  utcDate.setUTCDate(utcDate.getUTCDate() + daysToAdd);

  return utcDate.toISOString().slice(0, 10);
}

function formatDateForDisplay(dateValue: string) {
  if (!dateValue) {
    return "";
  }

  const [year, month, day] = dateValue.split("-");
  return `${year}/${month}/${day}`;
}

function parseDateInput(dateValue: string) {
  const normalizedValue = dateValue.trim().replaceAll("/", "-");
  const match = normalizedValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return "";
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const normalizedDate = utcDate.toISOString().slice(0, 10);

  return normalizedDate === normalizedValue ? normalizedDate : "";
}

function getDownloadFilename(
  contentDisposition: string | null,
  startDate: string,
  endDate: string,
) {
  const match = contentDisposition?.match(/filename\*?=(?:UTF-8''|\")?([^\";]+)\"?/i);

  if (match?.[1]) {
    return decodeURIComponent(match[1].replace(/\"/g, ""));
  }

  return `schedules_${startDate}_to_${endDate}.xlsx`;
}

function isDownloadableSpreadsheet(contentType: string, contentDisposition: string | null) {
  const normalizedContentType = contentType.toLowerCase();
  const normalizedContentDisposition = contentDisposition?.toLowerCase() ?? "";

  return (
    normalizedContentDisposition.includes(".xlsx") ||
    normalizedContentType.includes("application/octet-stream") ||
    normalizedContentType.includes("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  );
}

function getDateRangeError(startDate: string, endDate: string, isEndInclusive: boolean) {
  if (!startDate || !endDate) {
    return "";
  }

  if (isEndInclusive) {
    return endDate < startDate ? "End date must be on or after start date." : "";
  }

  return endDate <= startDate ? "End date must be after start date." : "";
}

type DateRange = {
  startDate: string;
  endDate: string;
  isEndInclusive: boolean;
};

function buildEmailDraftHref(dateRange: DateRange) {
  const searchParams = new URLSearchParams({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });

  return `/email-draft?${searchParams.toString()}`;
}

const TIMEZONE_OPTIONS = getAvailableTimeZones();

export default function Home() {
  const [timezone, setTimezone] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [startDateInput, setStartDateInput] = useState<string>("");
  const [endDateInput, setEndDateInput] = useState<string>("");
  const [isEndInclusive, setIsEndInclusive] = useState(true);
  const [startDateTouched, setStartDateTouched] = useState(false);
  const [endDateTouched, setEndDateTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [downloadedDateRange, setDownloadedDateRange] = useState<DateRange | null>(null);
  const initialized = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Set isHydrated after client-side hydration
  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (initialized.current || !isHydrated) {
      return;
    }

    initialized.current = true;

    const browserTimeZone = getBrowserTimeZone();
    const cachedTimezone = window.localStorage.getItem(TIMEZONE_STORAGE_KEY);
    const resolvedTimezone =
      cachedTimezone && TIMEZONE_OPTIONS.includes(cachedTimezone)
        ? cachedTimezone
        : browserTimeZone;
    const todayInBrowserTimezone = formatDateInTimeZone(new Date(), browserTimeZone);
    const nextEndDate = addDays(todayInBrowserTimezone, 1);

    setTimezone(resolvedTimezone);
    setStartDate(todayInBrowserTimezone);
    setEndDate(nextEndDate);
    // Use native date input value format (YYYY-MM-DD)
    setStartDateInput(todayInBrowserTimezone);
    setEndDateInput(nextEndDate);
    setIsReady(true);
  }, [isHydrated]);

  const normalizedStartDate = parseDateInput(startDateInput);
  const normalizedEndDate = parseDateInput(endDateInput);
  const dateRangeError = getDateRangeError(normalizedStartDate, normalizedEndDate, isEndInclusive);
  const startDateDisplay = formatDateForDisplay(startDate);
  const endDateDisplay = formatDateForDisplay(endDate);

  function updateTimezone(nextTimezone: string) {
    setTimezone(nextTimezone);
    window.localStorage.setItem(TIMEZONE_STORAGE_KEY, nextTimezone);
    setFeedback("");
    setDownloadedDateRange(null);

    if (startDateTouched) {
      return;
    }

    const nextStartDate = formatDateInTimeZone(new Date(), nextTimezone);
    const nextEndDate = addDays(nextStartDate, 1);
    setStartDate(nextStartDate);
    setStartDateInput(nextStartDate);

    if (!endDateTouched) {
      setEndDate(nextEndDate);
      setEndDateInput(nextEndDate);
    }
  }

  function handleStartDateChange(nextStartDate: string) {
    setStartDateTouched(true);
    setStartDateInput(nextStartDate);
    setFeedback("");
    setDownloadedDateRange(null);

    const normalizedStartDate = parseDateInput(nextStartDate);
    if (!normalizedStartDate) {
      return;
    }

    setStartDate(normalizedStartDate);
    // keep input in YYYY-MM-DD format for native date picker
    setStartDateInput(normalizedStartDate);

    if (!endDateTouched) {
      const nextEndDate = addDays(normalizedStartDate, 1);
      setEndDate(nextEndDate);
      setEndDateInput(nextEndDate);
    }
  }

  function handleEndDateChange(nextEndDate: string) {
    setEndDateTouched(true);
    setEndDateInput(nextEndDate);
    setFeedback("");
    setDownloadedDateRange(null);

    const normalizedEndDate = parseDateInput(nextEndDate);
    if (!normalizedEndDate) {
      return;
    }

    setEndDate(normalizedEndDate);
    setEndDateInput(normalizedEndDate);
  }

  function handleEndInclusiveChange(nextValue: boolean) {
    setIsEndInclusive(nextValue);
    setFeedback("");
    setDownloadedDateRange(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedStartDate = parseDateInput(startDateInput);
    const normalizedEndDate = parseDateInput(endDateInput);
    const validationError = getDateRangeError(normalizedStartDate, normalizedEndDate, isEndInclusive);
    if (!timezone || !normalizedStartDate || !normalizedEndDate || validationError) {
      setFeedback(validationError || "Select a timezone and both dates before downloading.");
      return;
    }

    setIsSubmitting(true);
    setFeedback("Checking backend health...");

    try {
      const healthResponse = await fetch("/api/health", {
        method: "GET",
      });

      if (!healthResponse.ok) {
        const errorText = await healthResponse.text();
        throw new Error(errorText || `Health check failed with status ${healthResponse.status}.`);
      }

      const healthPayload = (await healthResponse.json()) as { status?: string };
      if (healthPayload.status !== "ok") {
        throw new Error("Backend health check did not return ok.");
      }

      setFeedback("Successfully handshake with Backend. Processing schedules...");

      const response = await fetch(REPORT_PROXY_PATH, {
        method: "POST",
        body: new URLSearchParams({
          target_timezone: timezone,
          target_start_date: normalizedStartDate,
          target_end_date: normalizedEndDate,
          target_end_inclusive: String(isEndInclusive),
        }),
      });

      if (response.status === 204) {
        setFeedback("No schedules found within that date range.");
        return;
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Request failed with status ${response.status}.`);
      }

      setFeedback("Report ready. Starting download...");

      const responseClone = response.clone();
      const contentType = response.headers.get("content-type") ?? "";
      const contentDisposition = response.headers.get("content-disposition");

      if (!isDownloadableSpreadsheet(contentType, contentDisposition)) {
        const responseText = await responseClone.text();
        const noScheduleMessage = responseText.trim() || "No Schedules found within that date range";

        setFeedback(noScheduleMessage);
        return;
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        setFeedback("No Schedules found within that date range");
        return;
      }

      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = blobUrl;
      link.download = getDownloadFilename(response.headers.get("content-disposition"), normalizedStartDate, normalizedEndDate);
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);

      setFeedback("Download started.");
      setDownloadedDateRange({
        startDate: normalizedStartDate,
        endDate: normalizedEndDate,
        isEndInclusive,
      });
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to download the report.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_#fff7ed,_#f5f5f4_42%,_#e2e8f0_100%)] px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="absolute inset-x-0 top-0 -z-10 h-80 bg-[linear-gradient(135deg,_rgba(251,146,60,0.18),_rgba(59,130,246,0.12),_transparent_72%)]" />

      <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
        <div className="flex-1 pt-4 lg:max-w-xl">
          <p className="mb-4 inline-flex items-center rounded-full border border-white/60 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-600 shadow-sm backdrop-blur">
            Schedule report generator
          </p>
          <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            Pick a timezone, choose a date range, and download the Excel report.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
            The timezone is cached for convenience. The start date begins with today in your browser timezone,
            then stays stable once you edit it manually.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-sm backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Timezone</p>
              <p className="mt-2 text-sm text-slate-700">Cached in localStorage after selection.</p>
            </div>
            <div className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-sm backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Start date</p>
              <p className="mt-2 text-sm text-slate-700">Auto-updates only while untouched.</p>
            </div>
            <div className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-sm backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Download</p>
              <p className="mt-2 text-sm text-slate-700">Exports as an `.xlsx` file.</p>
            </div>
          </div>
        </div>

        <div className="w-full lg:max-w-xl">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:p-8"
          >
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-950">Generate report</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                The request is sent to <span className="font-medium text-slate-800">POST /report</span> using form data.
              </p>
            </div>

            <div className="space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Timezone</span>
                <select
                  value={timezone}
                  onChange={(event) => updateTimezone(event.target.value)}
                  disabled={!isReady || isSubmitting}
                  className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100"
                >
                  <option value="" disabled>
                    Select a timezone
                  </option>
                  {TIMEZONE_OPTIONS.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">Start date</span>
                  <input
                    type="date"
                    value={startDateInput}
                    onChange={(event) => handleStartDateChange(event.target.value)}
                    disabled={!isReady || isSubmitting}
                    className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100"
                  />
                  <span className="mt-2 block text-xs text-slate-500">Choose a start date.</span>
                </label>

                <div className="space-y-4">
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">End date</span>
                    <input
                      type="date"
                      value={endDateInput}
                      onChange={(event) => handleEndDateChange(event.target.value)}
                      disabled={!isReady || isSubmitting}
                      className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100"
                    />
                    <span className="mt-2 block text-xs text-slate-500">
                      Auto-fills to one day after start date until you edit it.
                    </span>
                  </label>

                  <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isEndInclusive}
                      onChange={(event) => handleEndInclusiveChange(event.target.checked)}
                      disabled={!isReady || isSubmitting}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-950 focus:ring-slate-300 disabled:cursor-not-allowed"
                    />
                    <span className="leading-6">Treat end date as inclusive.</span>
                  </label>
                </div>
              </div>

              {startDateDisplay && endDateDisplay ? (
                <p className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  Selected range: {startDateDisplay} 00:00AM - {endDateDisplay} {isEndInclusive ? "11:59PM" : "00:00AM"}
                </p>
              ) : null}

              {dateRangeError ? (
                <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {dateRangeError}
                </p>
              ) : null}

              {feedback ? (
                <p
                  className={`rounded-2xl px-4 py-3 text-sm ${
                    feedback === "Download started."
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {feedback}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!isReady || isSubmitting || Boolean(dateRangeError)}
                className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white shadow-lg shadow-slate-950/20 transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-300 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
              >
                {isSubmitting ? "Downloading…" : "Download report"}
              </button>

              {downloadedDateRange ? (
                <Link
                  href={buildEmailDraftHref(downloadedDateRange)}
                  className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
                >
                  Proceed to Email Draft Generator
                </Link>
              ) : null}
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
