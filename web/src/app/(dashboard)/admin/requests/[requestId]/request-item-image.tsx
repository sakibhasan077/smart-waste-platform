"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useState } from "react";

const isSecureImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

export function RequestItemImage({
  src,
  alt,
}: {
  src?: string;
  alt: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmed = src?.trim();
  if (!trimmed) {
    return null;
  }

  if (!isSecureImageUrl(trimmed) || failedSrc === trimmed) {
    return (
      <div className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
        <ImageOff aria-hidden="true" className="size-4" />
        <span className="sr-only">Image unavailable</span>
      </div>
    );
  }

  return (
    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
      <Image
        src={trimmed}
        alt={alt}
        fill
        unoptimized
        sizes="56px"
        className="object-cover"
        onError={() => setFailedSrc(trimmed)}
      />
    </div>
  );
}
