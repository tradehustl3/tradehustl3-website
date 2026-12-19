# Search and answer standards

Public inventory entries should return direct HTTPS 200, one matching canonical, crawl access and no noindex. Exclude private flows. Keep modification dates tied to the existing fingerprint process. Distinguish crawlability from Search Console indexing evidence.

Compare server markup with visible questions, answers, headlines, credential names and prices. Inspect hydrated output and schema types outside the parser separately. A zero block count needs template review. Require an issuer link, named reviewer and genuine review date for each record. Count unique records independently of trade associations.

Each month run each prompt in benchmarks.json three times in fresh US English sessions per engine with search enabled and personalization off. Record UTC, engine, version, prompt ID, repetition, transcript reference, brand mention, cited URLs and factual errors. Score each cohort separately as answers mentioning the brand and answers citing tradehustl3.com divided by completed answers. Record missing attempts separately. Compare only identical configurations and prompt versions.

Run python3 tools/ecgf/benchmark.py /private/answers.jsonl YYYY-MM EngineA EngineB with the actual engine names. Each private line contains engine, version, group (branded or nonbranded), prompt (exact text), repeat (1–3), utc (ISO UTC), reference (transcript location), answer and citations (URL array). Preserve the factual review alongside transcripts. Each engine has 12 expected samples. The scorer rejects repeated attempts and mixed versions. Empty cohorts have null rates. Do not use synthetic examples as observations.
