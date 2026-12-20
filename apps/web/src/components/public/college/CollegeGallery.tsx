"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, X } from "lucide-react";
import { CollegePhoto } from "./CollegePhoto";
import styles from "./CollegePage.module.css";

export function CollegeGallery({ images, name }: { images: string[]; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  return (
    <section id="college-photos" className={styles.section} aria-labelledby="photos-heading">
      <span className={styles.eyebrow}>A LOOK AROUND CAMPUS</span>
      <h2 id="photos-heading">Campus photos</h2>
      {images.length ? <>
        <p>{images.length} {images.length === 1 ? "photo" : "photos"} in this college listing. Select a photo for a larger view.</p>
        <div className={styles.gallery}>
          {images.map((src, index) => (
            <a key={src} href={src} target="_blank" rel="noopener noreferrer" aria-label={`View ${name} campus photo ${index + 1} of ${images.length}`} onClick={event => { event.preventDefault(); setActive(index); dialog.current?.showModal(); }}>
              <CollegePhoto src={src} alt={`${name} campus, photo ${index + 1}`} sizes="(max-width: 599px) 85vw, (max-width: 1099px) 44vw, 28vw" />
              <span>0{index + 1} <ArrowRight size={16} aria-hidden="true" /></span>
            </a>
          ))}
        </div>
        <dialog ref={dialog} className={styles.photoDialog} aria-label={`${name} campus photo viewer`}>
          <div className={styles.dialogBar}>
            <span aria-live="polite">{active + 1} / {images.length} · {name}</span>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close photo viewer"><X size={22} /></button>
          </div>
          <CollegePhoto src={images[active]} alt={`${name} campus, photo ${active + 1}`} sizes="95vw" className={styles.dialogPhoto} />
          {images.length > 1 && <div className={styles.dialogControls}>
            <button type="button" onClick={() => setActive((active + images.length - 1) % images.length)}><ArrowLeft size={18} aria-hidden="true" /> Previous photo</button>
            <button type="button" onClick={() => setActive((active + 1) % images.length)}>Next photo <ArrowRight size={18} aria-hidden="true" /></button>
          </div>}
        </dialog>
      </> : <div className={styles.emptyPhoto}><Building2 size={28} aria-hidden="true" /><p>Campus photos have not been added for this college yet.</p></div>}
    </section>
  );
}
