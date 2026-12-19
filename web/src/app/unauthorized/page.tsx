import Link from "next/link";
import { ArrowRightToLine, House } from "lucide-react";

function UnauthorizedIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 190"
      className="mx-auto h-auto w-full max-w-[300px]"
      fill="none"
    >
      <ellipse cx="150" cy="158" rx="105" ry="13" fill="#E8F6EC" />
      <path
        d="M52 59c7-21 27-34 49-29 16 4 21 18 37 18 20 0 29-15 52-10 22 5 41 24 43 46 2 20-11 34-8 52H72c4-19-25-47-20-77Z"
        fill="#EFFAF2"
      />
      <path
        d="M69 116c-15-3-28-12-34-25 15 0 28 6 36 17-5-13-5-26 1-38 10 14 13 28 8 42 8-8 18-12 30-12-8 13-20 22-35 25v20H69v-29Z"
        fill="#9EDDB3"
      />
      <path
        d="M224 122c11-3 20-11 24-22-11 1-20 6-26 15 4-11 3-22-2-32-7 12-9 24-5 36-7-7-15-10-25-10 7 11 17 18 29 20v17h5v-24Z"
        fill="#B6E7C5"
      />
      <path
        d="M151 24c-15 11-33 19-50 22v34c0 32 20 57 50 70 30-13 50-38 50-70V46c-18-3-35-11-50-22Z"
        fill="#35A66B"
      />
      <path
        d="M151 34c-13 9-27 15-41 18v28c0 25 15 46 41 59V34Z"
        fill="#58C889"
      />
      <path
        d="M151 34c13 9 27 15 41 18v28c0 25-15 46-41 59V34Z"
        fill="#26965B"
      />
      <path
        d="M137 80V68a14 14 0 0 1 28 0v12"
        stroke="white"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="130" y="76" width="42" height="42" rx="9" fill="white" />
      <circle cx="151" cy="94" r="5" fill="#35A66B" />
      <path d="M151 98v7" stroke="#35A66B" strokeWidth="4" strokeLinecap="round" />
      <circle cx="202" cy="117" r="22" fill="#F47878" />
      <path d="m194 109 16 16m0-16-16 16" stroke="white" strokeWidth="5" strokeLinecap="round" />
      <path d="m222 26 6-17m5 23 15-12m-10 21 18-3" stroke="#35A66B" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function LandscapeDecoration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 150"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full sm:h-32"
      fill="none"
    >
      <path d="M0 71c155 7 251 71 435 73h570c184-2 280-66 435-73v79H0V71Z" fill="#E6F5EA" />
      <path d="M0 106c145 4 267 42 430 44h580c163-2 285-40 430-44v44H0v-44Z" fill="#CDEBD6" />
      <path d="M38 77c-8-13-8-25-1-37 11 12 15 24 10 36 9-10 20-15 34-15-9 14-21 22-37 24v22h-6V77Z" fill="#B8E3C5" />
      <path d="M1402 77c8-13 8-25 1-37-11 12-15 24-10 36-9-10-20-15-34-15 9 14 21 22 37 24v22h6V77Z" fill="#B8E3C5" />
    </svg>
  );
}

export default function UnauthorizedPage() {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-white px-5 py-12 text-foreground sm:px-8">
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center text-center">
        <UnauthorizedIllustration />

        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#202B3A] sm:text-4xl">
          Unauthorized Access
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-6 text-[#566274] sm:text-base">
          You don&apos;t have permission to view this page.
          <br className="hidden sm:block" /> Please log in or contact the administrator if you think this is an error.
        </p>

        <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#29965D] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <House aria-hidden="true" className="size-4 fill-current" />
            Go to Homepage
          </Link>
          {/* <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#29965D] bg-white px-6 text-sm font-semibold text-[#202824] transition-colors hover:bg-[#F0F8F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowRightToLine aria-hidden="true" className="size-4" />
            Login
          </Link> */}
        </div>

        <div className="mt-8 flex w-full max-w-md flex-col items-center border-t border-[#E7ECE8] pt-5 text-[#758078]">
          <span className="mb-2 inline-flex size-6 items-center justify-center rounded-full text-[#29965D]" aria-hidden="true">
            <span className="text-xl leading-none">♻</span>
          </span>
          <p className="text-xs">
            Together for a Cleaner &amp; Greener Bangladesh <span className="text-[#29965D]">♥</span>
          </p>
        </div>
      </div>

      <LandscapeDecoration />
    </main>
  );
}
