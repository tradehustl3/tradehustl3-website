# No pre-written coaching when the model fails

Coaching text only ever comes from the live model. If the model fails, or a Guest hits a rate limit or the site-wide daily cap, the Customer can still answer the step with Tap-to-pick options and typing, and sees a "Coach unavailable, retry" notice. We do not fall back to canned coaching, because the owner's rule is that customers never see mocked or placeholder model output. The Interview step questions and the Tap-to-pick options are product copy and real trade data, not model output, so they stay available.

Guest calls to the Coach get the same protections as the help bot: limits keyed on a hash of the IP address, a per-session limit and one daily cap for the whole site.
