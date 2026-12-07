"use client";

import { useId, useState } from "react";
import { matchSuggestions } from "./skill-suggestions";

/**
 * Selectable example chips plus free-text entry. Nothing is ever pre-selected —
 * a value is only added to the resume intake if the user picks or types it.
 *
 * Optional, for long lists:
 * - `visibleCount` shows the first chips with a "Show N more" button.
 * - `collapsible` starts the group closed behind a toggle (open if it already
 *   has selections).
 * - `query` filters the chips; a search opens the group, and a group with no
 *   match and no selection is left out.
 * A selected chip is always shown, whatever the count, collapse or search.
 */
export function ChipField({
  label,
  hint,
  suggestions,
  values,
  onChange,
  visibleCount,
  collapsible = false,
  query = "",
}: {
  label: string;
  hint?: string;
  suggestions: string[];
  values: string[];
  onChange: (next: string[]) => void;
  visibleCount?: number;
  collapsible?: boolean;
  query?: string;
}) {
  const inputId = useId();
  const bodyId = useId();
  const [draft, setDraft] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState(() => !collapsible || values.length > 0);
  const selected = new Set(values.map((value) => value.toLowerCase()));
  const searching = query.trim() !== "";

  function toggle(value: string) {
    const key = value.toLowerCase();
    if (selected.has(key)) {
      onChange(values.filter((item) => item.toLowerCase() !== key));
    } else {
      onChange([...values, value]);
    }
  }

  function addDraft() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!selected.has(trimmed.toLowerCase())) onChange([...values, trimmed]);
    setDraft("");
  }

  const matching = matchSuggestions(suggestions, query);
  if (searching && matching.length === 0 && values.length === 0) return null;

  const limit = searching || showAll || visibleCount === undefined ? matching.length : visibleCount;
  const shown = matching.filter((option, index) => index < limit || selected.has(option.toLowerCase()));
  const hiddenCount = matching.length - shown.length;
  const custom = values.filter(
    (value) => !suggestions.some((option) => option.toLowerCase() === value.toLowerCase()),
  );
  const isOpen = open || searching;

  return (
    <div className="rb-chipfield" data-collapsed={collapsible && !isOpen ? "true" : undefined}>
      {collapsible ? (
        <button
          type="button"
          className="rb-chipfield-toggle"
          aria-expanded={isOpen}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
          disabled={searching}
        >
          <span>{label}</span>
          <small>{values.length ? `${values.length} selected` : `${suggestions.length} options`}</small>
          <span className="rb-chipfield-chevron" aria-hidden="true">{isOpen ? "▾" : "▸"}</span>
        </button>
      ) : (
        <label htmlFor={inputId}>{label}</label>
      )}
      {isOpen ? (
        <div id={bodyId}>
          {hint ? <p className="rb-chipfield-hint">{hint}</p> : null}
          <div className="rb-chips" role="group" aria-label={label}>
            {shown.map((option) => {
              const isOn = selected.has(option.toLowerCase());
              return (
                <button
                  type="button"
                  key={option}
                  className={`rb-chip${isOn ? " rb-chip-selected" : ""}`}
                  aria-pressed={isOn}
                  onClick={() => toggle(option)}
                >
                  {option}
                </button>
              );
            })}
            {custom.map((value) => (
              <button
                type="button"
                key={`custom-${value}`}
                className="rb-chip rb-chip-selected rb-chip-custom"
                aria-pressed={true}
                onClick={() => toggle(value)}
              >
                {value}<span aria-hidden="true"> ✕</span>
              </button>
            ))}
            {hiddenCount > 0 ? (
              <button type="button" className="rb-chip rb-chip-more" onClick={() => setShowAll(true)}>
                Show {hiddenCount} more
              </button>
            ) : null}
          </div>
          <div className="rb-chip-add">
            <input
              id={inputId}
              className="rb-chip-input"
              aria-label={collapsible ? `Add your own: ${label}` : undefined}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addDraft();
                }
              }}
              placeholder="Add your own…"
              maxLength={80}
            />
            <button type="button" className="rb-chip-add-btn" onClick={addDraft}>Add</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
