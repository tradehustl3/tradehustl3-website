# Accessibility

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

**Target:** WCAG 2.2 Level AA for public pages, the Resume Builder, checkout hand-off, and account email.

**Current standing:** not yet assessed. Automated checks exist, but no full WCAG audit is on record. Do not publish a claim that the site conforms until one is complete.

## What is checked now

| Check | Where |
|---|---|
| Accessibility lint rules on every pull request. **CODE** | `eslint.config.mjs` |
| 44-pixel phone tap targets on selected screens. **CODE** | `tests/phone-tap-targets.test.ts` |
| Phone layout measurement tool | `tools/visual/phone-audit.mjs` |
| Some animated areas respect reduced-motion settings | `app/page-shell.css`, `app/home-hub.module.css` |

Lint catches only some problems. It cannot judge reading order, contrast in context, or whether a screen reader user can finish a purchase.

## Standards for new work

- Everything works with a keyboard, in a sensible order, with a visible focus.
- Text contrast is at least 4.5:1, or 3:1 for large text and control borders. Check gold and red on navy, and text over photos.
- Every field has a visible label. Errors say what is wrong and how to fix it, and are announced.
- Nothing depends on color alone.
- Images that carry meaning have useful alternative text. Decorative images have none.
- Headings follow order. Links make sense out of context.
- Pages work at 200% zoom and at 320 pixels wide without sideways scrolling.
- 3D and motion effects stop under reduced-motion settings and never hide content.
- Time limits are stated and can be recovered from. Sign-in codes can be requested again.
- Video has captions. Audio has a transcript.

## Documents

Resume PDFs and DOCX files need real, selectable text in reading order. This serves both screen readers and applicant tracking systems. Tagged-PDF support has not been verified. **CONFIRM**

## Manual test

Run before a major release and at least twice a year. Record the results in [AUDIT_EVIDENCE.md](AUDIT_EVIDENCE.md).

| Journey | Keyboard | VoiceOver (iPhone) | TalkBack (Android) | 200% zoom |
|---|---|---|---|---|
| Home to a trade page | | | | |
| Start, intake, preview | | | | |
| Change style, reach checkout | | | | |
| Download after payment | | | | |
| Newsletter signup | | | | |
| Book page and tool store | | | | |

Include at least one person who uses assistive technology when possible.

## Barriers and requests

People can report a barrier to support@tradehustl3.com. Acknowledge within two business days and offer another way to complete the task, such as help by email, while it is fixed. A barrier that blocks signing in, paying, or downloading is High severity. **PROCESS**
