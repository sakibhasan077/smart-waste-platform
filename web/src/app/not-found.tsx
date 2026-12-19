"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, House, Lightbulb } from "lucide-react";

function NotFoundIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 560 210"
      className="mx-auto h-auto w-full max-w-140"
      fill="none"
    >
      <path d="M0 158c68-13 93-43 153-35 45 6 54 28 99 17 59-15 67-84 129-96 62-12 63 50 119 53v74H0v-13Z" fill="#EFFAF3" />
      <path d="M92 151c-7-20-4-41 10-59 11 17 12 35 4 53 14-17 31-25 52-25-13 21-31 34-55 38v18h-8v-25Z" fill="#A6DDB7" />
      <path d="M457 153c7-20 4-41-10-59-11 17-12 35-4 53-14-17-31-25-52-25 13 21 31 34 55 38v18h8v-25Z" fill="#A6DDB7" />
      <path d="M138 57h42v11h-42z" fill="#94623D" />
      <path d="M143 68h32v67h-32z" fill="#A87349" />
      <path d="M130 63a7 7 0 0 1 7-7h47a7 7 0 0 1 7 7v17h-61V63Z" fill="#F4C17E" />
      <path d="m140 71 7-5v10l-7-5Zm17-2h19v4h-19v-4Z" fill="#34483D" />
      <path d="M130 91a7 7 0 0 1 7-7h47a7 7 0 0 1 7 7v17h-61V91Z" fill="#F4C17E" />
      <path d="m140 99 7-5v10l-7-5Zm17-2h19v4h-19v-4Z" fill="#34483D" />
      <text x="201" y="145" fill="#176746" fontFamily="Arial, sans-serif" fontSize="112" fontWeight="800" letterSpacing="-8">4</text>
      <circle cx="297" cy="108" r="41" fill="#176746" />
      <path d="m296 80 10 17h-8l-4 7-5-8 5-9-5-7h7Zm23 35-10 17-4-7h-9l5-9h10l5-9 3 8Zm-43 0h20l-4 7 5 8h-10l-5-9h-10l4-6Z" fill="white" />
      <text x="341" y="145" fill="#176746" fontFamily="Arial, sans-serif" fontSize="112" fontWeight="800" letterSpacing="-8">4</text>
      <path d="M438 62c0-9 8-16 18-16h44c11 0 20 7 20 17l-5 75c-1 12-10 20-21 20h-32c-11 0-20-8-21-20l-3-76Z" fill="#36A86B" />
      <path d="M431 59c0-8 7-14 16-14h58c9 0 16 6 16 14v9h-90v-9Z" fill="#238B55" />
      <path d="M450 75h55l-3 57c-1 8-6 13-14 13h-21c-8 0-13-5-14-13l-3-57Z" fill="#4BC17B" />
      <path d="M463 89c3-3 7-3 10 0m11 0c3-3 7-3 10 0" stroke="#174C3C" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="468" cy="105" rx="3" ry="4" fill="#174C3C" /><ellipse cx="493" cy="105" rx="3" ry="4" fill="#174C3C" />
      <path d="M474 120c4-6 10-6 14 0" stroke="#174C3C" strokeWidth="3" strokeLinecap="round" />
      <path d="m474 131 6-10 6 10h-4l-2 4-2-4h-4Z" fill="white" />
      <circle cx="451" cy="158" r="9" fill="#285A47" /><circle cx="510" cy="158" r="9" fill="#285A47" />
      <path d="M472 28c-2-9 3-13 10-16 8-3 10-11 3-14m16 24c2-8 8-11 14-11" stroke="#2E9E64" strokeWidth="5" strokeLinecap="round" />
      <circle cx="486" cy="42" r="3" fill="#2E9E64" /><circle cx="514" cy="33" r="3" fill="#2E9E64" />
      <path d="M60 168c82 15 138 17 222 17h48c85 0 144-2 222-17" stroke="#B7E6C5" strokeWidth="5" strokeLinecap="round" />
      <path d="M195 30c7-11 21-11 28 0 7-9 19-8 25 1h-59c1-1 3-1 6-1Zm220-2c7-10 20-10 27 0 7-8 18-7 24 1h-56c1-1 3-1 5-1Z" fill="#D6F1E0" />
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

export default function NotFoundPage() {
  const router = useRouter();

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-white px-5 py-12 text-foreground sm:px-8">
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <NotFoundIllustration />
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#202B3A] sm:text-4xl">
          Page Not Found
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-6 text-[#566274] sm:text-base">
          Oops! The page you are looking for might have been moved,
          <br className="hidden sm:block" /> deleted, or never existed.
        </p>

        <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link href="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#29965D] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <House aria-hidden="true" className="size-4 fill-current" />
            Go to Homepage
          </Link>
          <button type="button" onClick={() => router.back()} className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#29965D] bg-white px-6 text-sm font-semibold text-[#202824] transition-colors hover:bg-[#F0F8F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Go Back
          </button>
        </div>

        <aside className="mt-6 flex w-full max-w-md items-center gap-3 rounded-2xl bg-[#EAF7EE] px-5 py-3.5 text-left">
          <Lightbulb aria-hidden="true" className="size-7 shrink-0 text-[#29965D]" />
          <div>
            <p className="text-sm font-semibold text-[#176746]">Need Help?</p>
            <p className="text-xs leading-5 text-[#566F60]">Try visiting our homepage to find what you need.</p>
          </div>
        </aside>
      </div>
      <LandscapeDecoration />
    </main>
  );
}
