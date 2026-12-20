# Resume Builder

The paid product that turns what a skilled-trades job seeker tells us into an accurate resume that ATS software can read. Its customers often arrive with no old resume, fuzzy dates and half-remembered certifications.

## People

**Customer**:
A person building their own resume.
_Avoid_: user, candidate, client

**Guest**:
A **Customer** who has not signed in yet.
_Avoid_: anonymous user, visitor

## Gathering facts

**Interview session**:
The conversation in which a **Customer** gives the facts for a resume, a few questions at a time, in fixed **Interview steps**.
_Avoid_: wizard, form, questionnaire

**Guided wizard**:
The step-by-step form that came before the **Interview session**. Drafts started in it still open in it.
_Avoid_: intake form, old flow

**Interview step**:
One of the fixed stages of an **Interview session**, in this order: trade, experience, skills/tools/certs, target job, work history, contact.
_Avoid_: page, screen, stage

**Round**:
The few questions shown together inside one **Interview step**. Each answer decides what the next **Round** asks.
_Avoid_: batch, question set

**Coach**:
The role the live AI model plays in an **Interview session**: it explains why a question matters, shows a strong answer for the trade, asks follow-ups and offers **Suggestions**. It never records a **Resume fact**.
_Avoid_: bot, assistant, AI writer

**Tap-to-pick option**:
A tool, certification or duty from the trade's catalog that a **Customer** can tap instead of typing. Tapping one is the **Customer** stating it.
_Avoid_: chip, suggestion, preset

## Facts and choices

**Resume fact**:
A claim on a resume that an employer could check: employer, job title, dates, certification, license, tool, duty, metric or education.
_Avoid_: content, data, detail

**Customer-stated fact**:
A **Resume fact** in the **Customer**'s own words, typed or tapped.

**Customer-confirmed fact**:
A **Resume fact** whose wording came from a **Suggestion** and that the **Customer** explicitly accepted.
_Avoid_: approved fact, verified fact

**To-confirm item**:
Something a **Customer** was unsure of ("customer to confirm"). It never appears on a resume; it waits on a checklist until the **Customer** states it, confirms it or drops it.
_Avoid_: placeholder, draft fact, pending fact

**Suggestion**:
Wording or a **Choice** offered by the **Coach**. A **Suggestion** about a fact is not a **Resume fact** until the **Customer** confirms it.
_Avoid_: recommendation (for facts), autofill

**Choice**:
A decision about how the resume presents true facts, with no right or wrong answer: the wording of the target job title, which skills come first, the **Template**. The **Coach** may recommend a **Choice**, never a **Resume fact**.
_Avoid_: preference, option

## The finished resume

**Career track**:
The kind of job the resume is written for (Field Pro, Modern Trade, Lead / Supervisor). It shapes emphasis and section headings, not the look.
_Avoid_: writing track, generation track, style

**Template**:
The visual layout of the resume. Changing it never changes the wording.
_Avoid_: theme, appearance, style, design

**Preview**:
The protected first resume a **Customer** sees before paying.
_Avoid_: draft, sample

**Unlock**:
The one-time purchase that releases the finished PDF and DOCX.
_Avoid_: upgrade, subscription

**AI correction**:
A paid rewrite of resume wording by the model after **Unlock**, from a limited allowance. Changing the **Template** and taking part in an **Interview session** never use one.
_Avoid_: credit, regeneration, edit
