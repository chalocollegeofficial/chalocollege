"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import styles from "./CollegePage.module.css";

export function CollegePhoto({ src, alt, className = "", sizes, preload = false }: { src: string; alt: string; className?: string; sizes: string; preload?: boolean }) {
  const [failed, setFailed] = useState("");
  return (
    <div className={`${styles.photo} ${className}`}>
      {failed === src ? (
        <div className={styles.photoUnavailable} role="img" aria-label={`${alt}: image currently unavailable`}>
          <ImageOff size={28} aria-hidden="true" />
          <span>This photo is currently unavailable.</span>
        </div>
      ) : (
        <Image src={src} alt={alt} fill sizes={sizes} preload={preload} onError={() => setFailed(src)} />
      )}
    </div>
  );
}
