"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import styles from "./ContentImage.module.css";

export function ContentImage({ src, alt, sizes, className = "", preload = false, contain = false }: { src: string; alt: string; sizes: string; className?: string; preload?: boolean; contain?: boolean }) {
  const [failed, setFailed] = useState("");
  return <div className={`${styles.image} ${contain ? styles.contain : ""} ${className}`}>
    {failed === src ? <div className={styles.fallback} role="img" aria-label={`${alt}: image unavailable`}><ImageOff size={26} aria-hidden="true" /><span>Image currently unavailable</span></div> : <Image src={src} alt={alt} fill sizes={sizes} preload={preload} onError={() => setFailed(src)} />}
  </div>;
}
