"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, House, Recycle, ShieldAlert } from "lucide-react";

function ForbiddenIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 210"
      className="mx-auto h-auto w-full max-w-72"
      fill="none"
    >
      <ellipse cx="160" cy="184" rx="112" ry="12" fill="#E8F6EC" />
      <path
        d="M54 82c8-33 38-53 69-45 17 4 24 17 43 17 23 0 32-18 58-10 27 8 43 32 39 58-3 18-17 29-16 51H76c3-24-30-42-22-71Z"
        fill="#EFFAF2"
      />
      <path d="M59 143c-15-4-26-14-31-27 14 1 26 8 33 19-4-14-2-27 6-38 8 15 9 29 3 43 9-8 20-11 31-9-9 12-22 19-37 21v17h-5v-26Z" fill="#9EDDB3" />
      <path d="M262 145c14-4 24-13 29-26-14 1-25 8-32 18 4-13 2-26-5-37-9 14-10 28-4 41-9-8-19-10-30-8 9 11 21 18 36 20v17h6v-25Z" fill="#B6E7C5" />
      <path d="M160 29c-17 12-36 20-55 23v39c0 34 22 61 55 75 33-14 55-41 55-75V52c-19-3-38-11-55-23Z" fill="#35A66B" />
      <path d="M160 40c-14 9-29 16-45 19v32c0 27 17 50 45 64V40Z" fill="#58C889" />
      <path d="M160 40c14 9 29 16 45 19v32c0 27-17 50-45 64V40Z" fill="#26965B" />
      <path d="M146 80V68a14 14 0 0 1 28 0v12" stroke="white" strokeWidth="6" strokeLinecap="round" />
      <rect x="139" y="77" width="42" height="42" rx="9" fill="white" />
      <circle cx="160" cy="94" r="5" fill="#35A66B" />
      <path d="M160 99v7" stroke="#35A66B" strokeWidth="4" strokeLinecap="round" />
      <circle cx="213" cy="125" r="23" fill="#F47878" />
      <path d="m205 117 16 16m0-16-16 16" stroke="white" strokeWidth="5" strokeLinecap="round" />
      <path d="m232 31 5-15m7 21 13-10m-7 21 16-2" stroke="#35A66B" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function LandscapeDecoration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 150"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full sm:h-32"
      fill="none"
    >
      <path d="M0 71c155 7 251 71 435 73h570c184-2 280-66 435-73v79H0V71Z" fill="#E6F5EA" />
      <path d="M0 106c145 4 267 42 430 44h580c163-2 285-40 430-44v44H0v-44Z" fill="#CDEBD6" />
      <path d="M38 77c-8-13-8-25-1-37 11 12 15 24 10 36 9-10 20-15 34-15-9 14-21 22-37 24v22h-6V77Z" fill="#B8E3C5" />
      <path d="M1402 77c8-13 8-25 1-37-11 12-15 24-10 36-9-10-20-15-34-15 9 14 21 22 37 24v22h6V77Z" fill="#B8E3C5" />
    </svg>
  );
}

export default function ForbiddenPage() {
  const router = useRouter();

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-white px-5 py-10 text-foreground sm:px-8">
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center text-center">
        <ForbiddenIllustration />

        <div className="mt-1 inline-flex items-center gap-2 rounded-full bg-[#EAF7EE] px-3 py-1 text-sm font-semibold text-[#176746]">
          <ShieldAlert aria-hidden="true" className="size-4" />
          Error 403
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#202B3A] sm:text-4xl">
          Access Forbidden
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-6 text-[#566274] sm:text-base">
          You don&apos;t have permission to access this page. If you believe this is a mistake,
          please contact an administrator.
        </p>

        <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#29965D] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <House aria-hidden="true" className="size-4 fill-current" />
            Go to Homepage
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#29965D] bg-white px-6 text-sm font-semibold text-[#202824] transition-colors hover:bg-[#F0F8F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Go Back
          </button>
        </div>

        <footer className="mt-8 flex w-full max-w-md flex-col items-center border-t border-[#E7ECE8] pt-5 text-[#758078]">
          <span className="mb-2 inline-flex size-6 items-center justify-center text-[#29965D]" aria-hidden="true">
            <Recycle className="size-5" />
          </span>
          <p className="text-xs">
            Together for a Cleaner &amp; Greener Bangladesh <span className="text-[#29965D]">♥</span>
          </p>
        </footer>
      </div>

      <LandscapeDecoration />
    </main>
  );
}
