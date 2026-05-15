import { Suspense } from "react";
import EmailDraftClient from "./email-draft-client";

export default function EmailDraftPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-700">
          Loading email draft generator...
        </main>
      }
    >
      <EmailDraftClient />
    </Suspense>
  );
}