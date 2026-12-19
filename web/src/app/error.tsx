"use client";

import Link from "next/link";
import { useState } from "react";
import { House, Lightbulb, RotateCw } from "lucide-react";

function ServerErrorIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 560 230"
      className="mx-auto h-auto w-full max-w-140"
      fill="none"
    >
      <path d="M24 28c38 4 54-8 83-28h-83v28Zm479-28c21 21 37 34 57 38V0h-57Z" fill="#E5F6EB" />
      <path d="M27 168c73-5 98-51 159-44 45 5 61 23 109 18 60-6 83-75 141-81 48-5 72 39 101 51v72H27v-16Z" fill="#EFFAF3" />
      <path d="M60 172c-10-23-8-43 6-62 12 18 14 37 5 57 16-16 34-23 55-21-15 20-33 32-61 35v20h-7v-29Zm430 0c10-23 8-43-6-62-12 18-14 37-5 57-16-16-34-23-55-21 15 20 33 32 61 35v20h7v-29Z" fill="#9ED9B0" />

      <text x="55" y="142" fill="#176746" fontFamily="Arial, sans-serif" fontSize="108" fontWeight="800" letterSpacing="-7">5</text>
      <text x="304" y="142" fill="#176746" fontFamily="Arial, sans-serif" fontSize="108" fontWeight="800" letterSpacing="-7">0</text>
      <text x="399" y="142" fill="#176746" fontFamily="Arial, sans-serif" fontSize="108" fontWeight="800" letterSpacing="-7">0</text>
      <path d="m271 80 25 45h-50l25-45Z" fill="#F7C85B" />
      <path d="M271 96v13m0 7v1" stroke="#34483D" strokeWidth="4" strokeLinecap="round" />

      {/* Friendly robot and laptop */}
      <path d="M367 48c0-19 16-34 36-34s36 15 36 34v8h-72v-8Z" fill="#D9F2E2" stroke="#607B86" strokeWidth="3" />
      <path d="M376 51c0-15 12-27 27-27s27 12 27 27v15h-54V51Z" fill="#F8FCFA" stroke="#607B86" strokeWidth="3" />
      <path d="m393 40 11-13 10 12-10 13-11-12Zm-13-12 7 8m41-8-7 8" stroke="#748894" strokeWidth="3" strokeLinecap="round" />
      <path d="M365 62c-8 0-14 7-14 15s6 15 14 15h8V62h-8Zm76 0c8 0 14 7 14 15s-6 15-14 15h-8V62h8Z" fill="#48B97A" stroke="#287A5A" strokeWidth="3" />
      <rect x="369" y="54" width="70" height="69" rx="25" fill="#F5FBF7" stroke="#607B86" strokeWidth="3" />
      <path d="M387 82c3 5 8 5 11 0m13 0c3 5 8 5 11 0" stroke="#607B86" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M391 101c7-6 16-6 23 0" stroke="#607B86" strokeWidth="3.5" strokeLinecap="round" />
      <path d="m394 111 7-11 7 11h-5l-2 4-2-4h-5Z" fill="#37A66B" />
      <path d="M382 121v32c0 9 7 15 16 15h12c9 0 16-6 16-15v-32" fill="#E5F6EB" stroke="#607B86" strokeWidth="3" />
      <path d="M386 136c-17 2-25 13-21 27l5 17h29l7-30m11-13c17 2 25 13 21 27l-5 17h-29l-7-30" fill="#F5FBF7" stroke="#607B86" strokeWidth="3" strokeLinejoin="round" />
      <path d="m379 164 13 11m45-11-13 11" stroke="#607B86" strokeWidth="3" strokeLinecap="round" />
      <path d="M436 157h56l-9 35h-57l10-35Z" fill="#627B86" />
      <path d="M444 163h39l-6 22h-39l6-22Z" fill="#DDECE5" />
      <path d="m463 168 5 8h-4l-2 4-3-5 3-5-3-3h4Zm10 12-5 7-2-3h-4l3-4h4l2-4 2 4Zm-19 0h9l-2 3 2 4h-4l-2-4h-5l2-3Z" fill="#37A66B" />
      <path d="M355 198c30 9 95 10 143 0" stroke="#B7E6C5" strokeWidth="5" strokeLinecap="round" />
      <path d="M471 37c10-7 16-18 14-28m2 27c14-6 20-15 20-26m-31 32c-1-12 4-22 13-30" stroke="#758B96" strokeWidth="3" strokeLinecap="round" />
      <path d="M467 28c-1-7 6-11 13-9 6 2 9 8 5 13-4 5-10 4-11 11" stroke="#758B96" strokeWidth="3" strokeLinecap="round" />
      <circle cx="474" cy="49" r="2" fill="#758B96" />
      <path d="M27 190h506" stroke="#B7E6C5" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function LandscapeDecoration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 150" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full sm:h-32" fill="none">
      <path d="M0 57c157 3 240 76 440 83h560c200-7 283-80 440-83v93H0V57Z" fill="#E3F5E9" />
      <path d="M0 94c154 5 263 49 434 53h572c171-4 280-48 434-53v56H0V94Z" fill="#C9ECD5" />
      <path d="M20 69c-6-14-5-27 4-39 9 13 10 25 4 37 10-9 21-12 35-10-11 12-23 18-38 18v23h-5V69Zm1400 0c6-14 5-27-4-39-9 13-10 25-4 37-10-9-21-12-35-10 11 12 23 18 38 18v23h5V69Z" fill="#A9DDB8" />
    </svg>
  );
}

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ reset }: ErrorPageProps) {
  const [isRetrying, setIsRetrying] = useState(false);

  function handleRetry() {
    setIsRetrying(true);
    reset();
    // Keep the control responsive if the boundary remains in an error state.
    window.setTimeout(() => setIsRetrying(false), 800);
  }

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-white px-5 py-10 text-foreground sm:px-8">
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <ServerErrorIllustration />
        <h1 className="mt-0 text-2xl font-extrabold tracking-tight text-[#202B3A] sm:text-3xl">
          Internal Server Error
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-6 text-[#566274] sm:text-base">
          Oops! Something went wrong on our server.
          <br /> Please try again later.
        </p>

        <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={handleRetry}
            disabled={isRetrying}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#29965D] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary disabled:cursor-wait disabled:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <RotateCw aria-hidden="true" className={`size-4 ${isRetrying ? "animate-spin" : ""}`} />
            {isRetrying ? "Trying..." : "Try Again"}
          </button>
          <Link href="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#29965D] bg-white px-6 text-sm font-semibold text-[#202824] transition-colors hover:bg-[#F0F8F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <House aria-hidden="true" className="size-4 fill-current" />
            Go to Homepage
          </Link>
        </div>

        <aside className="mt-6 flex w-full max-w-lg items-center gap-4 rounded-2xl bg-[#EAF7EE] px-5 py-3.5 text-left">
          <Lightbulb aria-hidden="true" className="size-8 shrink-0 text-[#29965D]" />
          <div className="border-l border-[#B7E6C5] pl-4">
            <p className="text-sm font-semibold text-[#176746]">Still having issues?</p>
            <p className="text-xs leading-5 text-[#566F60]">
              Our support team is here to help. <Link href="/" className="font-semibold text-[#176746] underline underline-offset-2">Contact us</Link> if the problem persists.
            </p>
          </div>
        </aside>

        <footer className="mt-5 flex w-full max-w-lg flex-col items-center gap-2 text-xs text-[#566274]">
          <div className="flex w-full items-center gap-3 text-[#29965D]">
            <span className="h-px flex-1 bg-[#DDE4DC]" />
            <span aria-label="EcoCycle recycling" className="text-lg leading-none">♻</span>
            <span className="h-px flex-1 bg-[#DDE4DC]" />
          </div>
          <p>Together for a Cleaner &amp; Greener Bangladesh <span className="text-[#29965D]">♥</span></p>
        </footer>
      </div>
      <LandscapeDecoration />
    </main>
  );
}
