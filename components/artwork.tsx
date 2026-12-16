"use client";

import { useEffect, useState } from "react";
import { Disc3, Music2 } from "lucide-react";

interface ArtworkProps {
  src?: string | null;
  alt: string;
  className?: string;
  iconOnly?: boolean;
}

export default function Artwork({ src, alt, className = "", iconOnly = false }: ArtworkProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <div className={`artwork-fallback ${className}`} role="img" aria-label={alt}>
        {iconOnly ? <Music2 aria-hidden="true" /> : <Disc3 aria-hidden="true" />}
      </div>
    );
  }

  return (
    <img
      className={`artwork-image ${className}`}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      draggable={false}
    />
  );
}
