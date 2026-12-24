# The no-invented-facts rule is a code check, tested in CI; live-model evals run on demand

"The model may not add a fact the customer didn't give" is enforced by deterministic code that compares model output against the Customer's recorded facts, not by prompt wording alone. It is built test-first, and the normal test run feeds it synthetic model outputs that are labelled test-only. A separate eval suite calls the live model and runs only when someone starts it, because each run costs money and the model's answers vary between runs, which would make CI unreliable.

The existing credential-grounding tests stay in place and must keep passing.
