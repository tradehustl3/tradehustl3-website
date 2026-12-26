"use client";

import { useRef } from "react";
import { sampleResume, SAMPLE_RESUME_LABEL } from "../../docs/pr186/sample-resume";

/** The same fictional resume as the thumbnail, readable without image zoom. */
export function SampleResume() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <figure className="rb-start-sample">
      <button type="button" className="rb-sample-open" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/resume-templates/plain.png" srcSet="/resume-templates/plain.png 371w, /resume-templates/plain-2x.webp 742w" sizes="(max-width: 720px) min(480px, 100vw - 84px), max(372px, min(500px, 46vw))" width={371} height={480} alt="Sample resume in the Field Pro style" decoding="async" />
        <span>Expand sample <span aria-hidden="true">↗</span></span>
      </button>
      <figcaption>{SAMPLE_RESUME_LABEL} · Field Pro style</figcaption>
      <dialog className="rb-sample-dialog" ref={dialog} aria-labelledby="sample-resume-title">
        <div className="rb-sample-dialog-heading">
          <h2 id="sample-resume-title">Sample trade resume</h2>
          <button type="button" className="rb-button rb-button-secondary" onClick={() => dialog.current?.close()}>Close sample</button>
        </div>
        <p><strong>{SAMPLE_RESUME_LABEL}</strong>. Read the fictional sample below or open the PDF for a closer look.</p>
        <a className="rb-text-link" href="/resume-templates/plain-sample.pdf" target="_blank" rel="noopener noreferrer">Open sample PDF <span aria-hidden="true">↗</span></a>
        <div className="rb-sample-readable">
          {/* Text is real HTML, so it stays readable and wraps at narrow phone widths. */}
          <article aria-label="Fictional example resume">
            <h3>{sampleResume.basics.fullName}</h3>
            <p>{sampleResume.basics.targetTitle} · {sampleResume.basics.location}<br />{sampleResume.basics.email} · {sampleResume.basics.phone}</p>
            <h4>Professional Summary</h4>
            <p>{sampleResume.summary}</p>
            <h4>Skills &amp; Certifications</h4>
            <p>{sampleResume.skills.join(" · ")}</p>
            <p>{sampleResume.certifications.map((item) => item.name).join(" · ")}</p>
            <h4>Work Experience</h4>
            {sampleResume.experience.map((role) => <section key={`${role.employer}-${role.startDate}`}>
              <p><strong>{role.jobTitle} · {role.employer}</strong><br />{role.startDate}–{role.endDate}</p>
              <ul>{role.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
            </section>)}
            <h4>Education</h4>
            {sampleResume.education.map((item) => <p key={item.institution}>{item.credential} · {item.institution} · {item.year}</p>)}
          </article>
        </div>
      </dialog>
    </figure>
  );
}
