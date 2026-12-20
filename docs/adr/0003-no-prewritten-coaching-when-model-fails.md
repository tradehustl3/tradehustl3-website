# Fixed question text, live coaching, and no pre-written coaching when the model fails

Each Interview step's questions and their one-line "why this matters" are fixed text we write and check, because they must be correct on every turn and need no tailoring. Everything specific to the Customer comes only from the live model (the Coach): the example of a strong answer for their trade and level, follow-up questions, Suggestions, and the closing "what to do next".

If the model fails, or a Guest hits a rate limit or the site-wide daily cap, the Customer can still answer with Tap-to-pick options and typing, and sees a "Coach unavailable, retry" notice. We do not fall back to canned coaching, because the owner's rule is that customers never see mocked or placeholder model output. Fixed question text and Tap-to-pick options are product copy and real trade data, not model output, so they are not covered by that rule.

Guest calls to the Coach get the same protections as the help bot: limits keyed on a hash of the IP address, a per-session limit and one daily cap for the whole site.
