"use client";
import Image from "next/image";
import { useState, useRef } from "react";
import { PICKER_TEMPLATES, TEMPLATE_LABELS } from "../worker/resume-templates";
import { RESUME_BUILDER_PRICE } from "./site";
import type { HomeGuide } from "./home-guide";
import { SocialProfiles } from "./footer-enhancements";
import { sampleResume, SAMPLE_RESUME_LABEL } from "../docs/pr186/sample-resume";

const parts = [
  <div key="0">
    <p className="fine" style={{ fontWeight: 700, fontSize: "0.82rem", lineHeight: 1.35, color: "#0a2443", backgroundColor: "#fff", padding: "2px 4px", borderRadius: 3 }}>{SAMPLE_RESUME_LABEL}</p>
    <div className="person">{sampleResume.basics.fullName}</div>
    <div className="role">HVAC Apprentice</div>
    <div className="contact">
      {sampleResume.basics.location} · {sampleResume.basics.phone}
      <br />
      {sampleResume.basics.email}
    </div>
  </div>,
  <div key="1">
    <h3>Profile</h3>
    Maintenance helper with a year of experience supporting HVAC service calls
    in apartment communities. Trained in preventive maintenance and work order
    documentation.
  </div>,
  <div key="2">
    <h3>Technical skills</h3>
    Filter replacement · Airflow checks · Hand tools · Equipment inspections ·
    Service logs
  </div>,
  <div key="3">
    <h3>Experience</h3>
    <div className="job">
      <b>Maintenance Helper</b>
      <span>2025 – Present</span>
    </div>
    <div className="company">Example Apartments (fictional) · Example City, USA</div>
    <ul>
      <li>
        Replaced filters across 48 apartments each month and logged completion
        by unit.
      </li>
      <li>
        Recorded supply and return air temperatures for technician review during
        service calls.
      </li>
      <li>
        Tracked parts used on each job and flagged low stock before scheduled
        maintenance.
      </li>
    </ul>
    <div className="job">
      <b>Warehouse Associate</b>
      <span>2023 – 2025</span>
    </div>
    <div className="company">Example Supply (fictional) · Example City, USA</div>
    <ul>
      <li>
        Matched incoming HVAC parts to packing slips and organized orders for
        service crews.
      </li>
    </ul>
  </div>,
  <div key="4">
    <h3>Education</h3>
    <b>HVAC Fundamentals Certificate (illustrative)</b>
    <br />
    Example Technical School (fictional) · 2025
  </div>,
  <div key="5">
    <h3>Certifications</h3>
    EPA Section 608 Universal (illustrative) · OSHA 10-Hour Construction Safety Training (illustrative)
  </div>,
];
const orders = [
  [1, 2, 3, 4, 5],
  [5, 2, 1, 3, 4],
  [3, 1, 2, 5, 4],
  [],
  [2, 3, 5, 4, 1],
];
function ResumeCarousel() {
  const [index, setIndex] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const key = PICKER_TEMPLATES[index];
  function change(delta: number) {
    setIndex(
      (i) => (i + delta + PICKER_TEMPLATES.length) % PICKER_TEMPLATES.length,
    );
  }
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Fictional HVAC resume example"
      className={"paper " + key}
    >
      <div className="picker" role="group" aria-label="Resume style controls">
        <button
          type="button"
          onKeyDown={(e) => {
            if (e.target instanceof HTMLSelectElement) return;
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              change(e.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          aria-label="Previous resume style"
          onClick={() => change(-1)}
        >
          ←
        </button>
        <select
          aria-label="Resume example style"
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {PICKER_TEMPLATES.map((k, i) => (
            <option key={k} value={i}>
              {TEMPLATE_LABELS[k].label}
            </option>
          ))}
        </select>
        <output aria-live="polite">
          {index + 1} / {PICKER_TEMPLATES.length}
        </output>
        <button
          type="button"
          onKeyDown={(e) => {
            if (e.target instanceof HTMLSelectElement) return;
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              change(e.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          aria-label="Next resume style"
          onClick={() => change(1)}
        >
          →
        </button>
      </div>
      <div
        className="sheet"
        onTouchStart={(e) => {
          const p = e.touches[0];
          start.current =
            e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null;
        }}
        onTouchCancel={() => {
          start.current = null;
        }}
        onTouchEnd={(e) => {
          const p = start.current;
          start.current = null;
          if (!p) return;
          const dx = e.changedTouches[0].clientX - p.x,
            dy = e.changedTouches[0].clientY - p.y;
          if (Math.abs(dx) > 55 && Math.abs(dx) > 1.6 * Math.abs(dy))
            change(dx < 0 ? 1 : -1);
        }}
      >
        <div className="cvhead">{parts[0]}</div>
        {key === "sidebar" ? (
          <>
            <aside>
              {parts[5]}
              {parts[2]}
            </aside>
            <div>
              {parts[1]}
              {parts[3]}
            </div>
          </>
        ) : (
          orders[index].map((i) => <section key={i}>{parts[i]}</section>)
        )}
        {key === "sidebar" ? <div className="education">{parts[4]}</div> : null}
      </div>
    </section>
  );
}
function Kit({ guide }: { guide: HomeGuide }) {
  const [id, setId] = useState(0),
    [level, setLevel] = useState(0);
  const trade = guide.trades[id],
    stage = guide.tiers[level],
    items = trade.stages[level];
  return (
    <section id="tools">
      <div className="row">
        <div>
          <label htmlFor="trade-guide">
            Tool guide / {guide.trades.length} trades
          </label>
          <h2>Build your kit</h2>
        </div>
        <select
          id="trade-guide"
          aria-label="Choose your trade"
          value={id}
          onChange={(e) => setId(Number(e.target.value))}
        >
          {guide.trades.map((t, i) => (
            <option key={t.slug} value={i}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div className="tabs">
        {guide.tiers.map((s, i) => (
          <button
            type="button"
            key={s.id}
            aria-pressed={level === i}
            onClick={() => setLevel(i)}
          >
            {s.label}
            <span>{["Day one", "On the job", "Advanced"][i]}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <h3>{stage.question}</h3>
        <p>{stage.summary}</p>
        {items.length > 0 ? (
          <>
            <p className="fine">
              {guide.disclosure} Amazon handles checkout, shipping and returns.
            </p>
            <div className="grid">
              {items.map((p) => (
                <article key={p.id}>
                  <a
                    href={p.href}
                    target="_blank"
                    rel="sponsored nofollow noopener noreferrer"
                    data-analytics-event="cta_click"
                    data-item={p.id}
                    data-location="homepage_tools"
                  >
                    <Image {...p.image} alt={p.image.alt} />
                    <small>{p.model}</small>
                    <h3>{p.name}</h3>
                    <p>{p.features}</p>
                    <div className="shop">Check price on Amazon</div>
                  </a>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="kitAdvice">
            <h3>{trade.name}</h3>
            <p>{[trade.intro, trade.focus, trade.description][level]}</p>
            {level === 0 && (
              <ul>
                {trade.checklist.map((t) => (
                  <li key={t.name}>
                    <b>{t.name}</b> — {t.purpose}
                  </li>
                ))}
              </ul>
            )}
            <a className="btn" href={trade.path}>
              Open {trade.name} guide →
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
export function Experience({ guide }: { guide: HomeGuide }) {
  return (
    <div className="thHome">
      <div className="careerHero">
        <div className="wrap">
          <div>
            <section className="intro">
              <small>Enter • Earn • Elevate</small>
              <h1>
                Build your future
                <br />
                in the <span>skilled trades</span>
              </h1>
              <p>
                Build a resume around your trade, training and hands-on
                experience.
              </p>
            </section>
            <ResumeCarousel />
            <a
              className="btn red aftercv"
              href="/resume-builder/start"
              data-analytics-event="cta_click"
              data-location="homepage_after_sample"
              data-item="resume_builder"
            >
              Build My Resume — Free Preview
            </a>
            <section className="action">
              <div className="buttons">
                <a
                  className="btn red"
                  href="/resume-builder/start"
                  data-analytics-event="cta_click"
                  data-location="homepage_resume_builder"
                  data-item="resume_builder"
                >
                  Build My Resume — Free Preview
                </a>
                <a className="btn outline" href="#book">
                  Book &amp; Teacher’s Guide
                </a>
              </div>
              <div className="fine">
                Free preview · ${RESUME_BUILDER_PRICE} one-time download
              </div>
              <button
                type="button"
                className="botcall"
                id="homepage-help"
                onClick={() => window.dispatchEvent(new Event("th3:help"))}
              >
                <Image
                  className="robot"
                  src="/optimized/hustl3-bot-v1.webp"
                  width={112}
                  height={140}
                  alt=""
                />
                <span>
                  <strong>Ask HUSTL3 BOT</strong>Resumes, books, tools &amp;
                  more
                </span>
              </button>
            </section>
          </div>
        </div>
      </div>
      <div className="wrap">
        <div className="work">
          <div className="paths">
            <a href="/resume-builder/start">
              <svg
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M3 7H21V21H3ZM8 7V3H16V7M3 12Q12 16 21 12M12 13V16"></path>
              </svg>
              <b>Get hired</b>
              <span>Start a trade resume</span>
            </a>
            <a href="#book">
              <svg
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21"></path>
              </svg>
              <b>Learn a trade</b>
              <span>Books and classroom guides</span>
            </a>
            <a href="#resources">
              <svg
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M19 9A7 7 0 1 1 5 9A7 7 0 1 1 19 9M9 9L11 11L15 7M7 14L6 22L12 19L18 22L17 14"></path>
              </svg>
              <b>Get certified</b>
              <span>Training and resources</span>
            </a>
            <a href="#tools">
              <svg
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M21 6L17 10L14 7L18 3Q10 1 10 10L3 17Q1 23 7 21L14 14Q23 14 21 6Z"></path>
              </svg>
              <b>Find tools</b>
              <span>Shop by trade and stage</span>
            </a>
          </div>
          <Kit guide={guide} />
        </div>
        <section className="shelf" id="book">
          <div className="covers">
            <a className="volume" href="/book">
              <Image
                src="/optimized/book-cover-v4.webp"
                loading="eager"
                width={300}
                height={480}
                alt="TRADE HUSTL3"
              />
            </a>
            <a className="volume" href="/educators">
              <Image
                src="/optimized/teachers-guide-cover-v1.webp"
                loading="eager"
                width={300}
                height={388}
                alt="Teacher’s Guide"
              />
            </a>
          </div>
          <div>
            <small>Zachary Ellis • Author &amp; founder</small>
            <h2>From classroom to jobsite</h2>
            <p>
              Explore career paths in TRADE HUSTL3. Bring the lessons into your
              classroom with the Teacher’s Guide.
            </p>
            <div className="buttons">
              <a className="btn red" href="/book">
                Explore Both Books
              </a>
              <a href="/book#availability">Choose a format →</a>
            </div>
          </div>
        </section>
        <section className="resources" id="resources">
          <small>Career resources</small>
          <h2>Plan your next step</h2>
          <a href="/resources/certifications">Explore trade certifications</a>
          <a href="/resources">Browse career resources</a>
          <a href="/resume-builder/start">See how the Resume Builder works</a>
        </section>
      </div>
    </div>
  );
}
export function BrandFooter() {
  return (
    <div className="thHome">
      <div className="footrow">
        <a href="#top" className="logo">
          <Image
            src="/optimized/th3-logo-header.webp"
            width={110}
            height={71}
            alt="TRADE HUSTL3 home"
          />
        </a>
        <SocialProfiles />
      </div>
    </div>
  );
}
