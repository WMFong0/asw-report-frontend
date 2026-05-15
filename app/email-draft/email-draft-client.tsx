"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

function getDateRangeError(startDate: string, endDate: string) {
  if (!startDate || !endDate) {
    return "";
  }

  return endDate <= startDate ? "End date must be after start date." : "";
}

const UPDATED_REBOOT_SCHEDULE_UPLOAD_PATH = "/api/updated-reboot-schedules";

type DateRangeState = {
  startDate: string;
  endDate: string;
};

function getInitialDateRangeFromUrl(searchParams: { get(name: string): string | null }) {
  return {
    startDate: searchParams.get("startDate") ?? "",
    endDate: searchParams.get("endDate") ?? "",
  };
}

export default function EmailDraftClient() {
  const searchParams = useSearchParams();
  const [dateRange, setDateRange] = useState<DateRangeState>(() => getInitialDateRangeFromUrl(searchParams));
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const dateRangeError = getDateRangeError(dateRange.startDate, dateRange.endDate);

  const selectedFileSummary = useMemo(() => {
    if (selectedFiles.length === 0) {
      return "No files selected yet.";
    }

    return `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} selected.`;
  }, [selectedFiles]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setSelectedFiles(Array.from(event.target.files ?? []));
    setFeedback("");
  }

    async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selectedFiles.length === 0) {
      setFeedback("Select at least one updated reboot schedule file before uploading.");
      return;
    }

    setIsUploading(true);
    setFeedback("Processing and downloading email draft...");

    try {
      const formData = new FormData();
      formData.append("excel_file", selectedFiles[0]);
      
      const response = await fetch(UPDATED_REBOOT_SCHEDULE_UPLOAD_PATH, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Upload failed with status ${response.status}.`);
      }

      // 1. Convert response to a Blob (Binary Large Object)
      const blob = await response.blob();

      // 2. Create a temporary local URL for the blob
      const url = window.URL.createObjectURL(blob);

      // 3. Create a hidden 'a' tag to trigger the download
      const link = document.createElement("a");
      link.href = url;
      
      // Get filename from header or use default
      const contentDisposition = response.headers.get("Content-Disposition");
      const filename = contentDisposition
        ? contentDisposition.split('filename="')[1]?.split('"')[0]
        : "reboot_schedule.eml";
      
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      
      // 4. Trigger click and cleanup
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);

      setFeedback("Email draft generated and downloaded successfully.");
      setIsUploading(false);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to process upload.");
    } finally {
      setIsUploading(false);
    }
  }


  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_#eff6ff,_#f8fafc_40%,_#f1f5f9_100%)] px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="absolute inset-x-0 top-0 -z-10 h-72 bg-[linear-gradient(135deg,_rgba(37,99,235,0.18),_rgba(14,165,233,0.12),_transparent_72%)]" />

      <section className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <div className="rounded-3xl border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:p-8">
          <p className="mb-4 inline-flex items-center rounded-full border border-white/60 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-600 shadow-sm backdrop-blur">
            Email draft generator
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            Prepare the email draft automatically
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            The date range is carried over as local state on this page, and the upload step forwards the selected files to the backend for parsing.
          </p>
        </div>

        <form
          onSubmit={handleUpload}
          className="rounded-3xl border border-white/70 bg-white/85 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:p-8"
        >

          <div className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Updated reboot schedule files</span>
              <input
                type="file"
                accept=".xlsx, .xls, .xlsm, .xlsb, .xltx, .xltm, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, application/vnd.ms-excel.sheet.macroEnabled.12, application/vnd.ms-excel.sheet.binary.macroEnabled.12" 
                onChange={handleFileChange}
                className="block w-full rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 file:mr-4 file:rounded-full file:border-0 file:bg-slate-950 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:border-slate-400"
              />
            </label>

            <p className="text-sm text-slate-600">{selectedFileSummary}</p>

            {feedback ? (
              <p className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{feedback}</p>
            ) : null}

            <button
              type="submit"
              disabled={isUploading || selectedFiles.length === 0 || Boolean(dateRangeError)}
              className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white shadow-lg shadow-slate-950/20 transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-300 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
            >
              {isUploading ? "Uploading…" : "Upload Updated Reboot Schedules"}
            </button>

          </div>
        </form>

        <div className="flex justify-start">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
          >
            Back to report generator
          </Link>
        </div>
      </section>
    </main>
  );
}