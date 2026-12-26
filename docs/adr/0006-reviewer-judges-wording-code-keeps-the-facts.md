# The independent reviewer judges wording; code keeps the facts

The fact guard compared each resume line with the Customer's own words and rejected it when fewer than two thirds matched. In a live test it rejected an accurate, well-written draft and put the Customer's raw notes back in its place. Professional rewording is what the Customer pays for, and word matching can't tell it from invention.

When the independent AI review is on, code now requires half of a line's words to come from the Customer, and the reviewer compares the meaning of every line with the Customer's facts. When the review is off, the two-thirds rule still applies. If the review is on but no reviewer answers, nothing is delivered.

ADR-0004 still holds. Code alone decides employers, job titles, dates, credentials, numbers, skills, trade processes, years of experience and leadership, and the reviewer can't excuse any of them. The half-matching floor is also code, so a wholly invented line is stopped even if the reviewer misses it.

If the reviewer still refuses up to three skill, bullet or additional-information lines after the one correction, code removes those lines and puts back the Customer's own note where a duty would be lost. Any other factual finding still rejects the draft.

## Considered options

- **Only improve word matching.** Done as well (word endings, trade synonyms), but it can't judge meaning, so good lines would still be rejected.
- **Leave wording entirely to the reviewer.** Rejected: an invented duty would then depend on one model noticing it.
