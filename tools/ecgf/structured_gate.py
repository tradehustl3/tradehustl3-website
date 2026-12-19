"""ECGF-AEO-003: strict, read-only production/candidate graph reconciliation.

Run with the existing candidate review server listening on 127.0.0.1:5173.
Never sends credentials, follows redirects, or performs a production write.
"""
import hashlib
import json
import re
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, build_opener

from audit import Direct, Page, ROOT, SITE, inspect, normalize, nodes

HOME_PAGE = SITE + "/#webpage"
HOME_APP = SITE + "/#resume-builder"
ORG = SITE + "/#organization"
PERSON = SITE + "/#zachary-ellis"
WEBSITE = SITE + "/#website"
HOME_IDS = {HOME_PAGE, HOME_APP}
SHARED = {ORG: "Organization", PERSON: "Person", WEBSITE: "WebSite"}
BASELINE = "docs/compliance/production-2026-12-19.json"


def fetch(origin, path):
    try:
        with build_opener(Direct).open(
            Request(origin + path, headers={"User-Agent": "TH3-ECGF/1.0"}),
            timeout=15,
        ) as response:
            return response.status, response.read().decode(), ",".join(
                response.headers.get_all("X-Robots-Tag", [])
            )
    except HTTPError as exc:
        return exc.code, "", ""


def entities(doc):
    if isinstance(doc, list):
        for child in doc:
            yield from entities(child)
    elif isinstance(doc, dict):
        if "@graph" in doc:
            yield from entities(doc["@graph"])
        else:
            yield {k: v for k, v in doc.items() if k != "@context"}


def fingerprint(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def graph_counter(items):
    return Counter(map(fingerprint, items))


def identified(items, ident):
    return [item for item in items if item.get("@id") == ident]


def offers(value, owner=None):
    if isinstance(value, dict):
        if value.get("@type") != "Offer" and value.get("@type"):
            owner = {"id": value.get("@id"), "type": value.get("@type"), "name": value.get("name")}
        if value.get("@type") == "Offer":
            yield owner, value
        for child in value.values():
            yield from offers(child, owner)
    elif isinstance(value, list):
        for child in value:
            yield from offers(child, owner)


def capture(origin, path):
    status, html, header = fetch(origin, path)
    page = Page()
    page.feed(html)
    report = inspect(path, html, header)
    parsed = []
    for raw in page.ld:
        try:
            parsed.append(json.loads(raw))
        except ValueError:
            pass  # Existing strict scanner records invalid-jsonld; raw block is retained.
    items = [item for doc in parsed for item in entities(doc)]
    body = normalize(" ".join(page.text))
    offer_rows = []
    for owner, offer in offers(parsed):
        price = str(offer.get("price"))
        matches = list(re.finditer(re.escape(price), body))
        offer_rows.append({
            "owner": owner, "offer": offer,
            "legacy_price_flag": not matches,
            "text_excerpts": [body[max(0, m.start()-90):m.end()+90] for m in matches[:12]],
        })
    return {
        "status": status, "canonical": page.canonical,
        "scanner": report, "html_sha256": hashlib.sha256(html.encode()).hexdigest(),
        "raw_jsonld": page.ld, "entities": items, "offers": offer_rows,
    }, html


def compare(path, production, candidate, before_html, after_html, baseline):
    failures = []
    p, c = production["entities"], candidate["entities"]
    if production["status"] != 200 or candidate["status"] != 200:
        failures.append("non-200")
    if set(production["scanner"]["issues"]) - set(baseline):
        failures.append("new-production-finding")
    if candidate["scanner"]["issues"]:
        failures.append("candidate-scanner-finding")
    expected = p if path == "/" else [x for x in p if x.get("@id") not in HOME_IDS]
    if graph_counter(expected) != graph_counter(c):
        failures.append("unexpected-entity-difference")
    for ident, typ in SHARED.items():
        a, b = identified(p, ident), identified(c, ident)
        if len(a) != 1 or len(b) != 1 or a != b or b[0].get("@type") != typ:
            failures.append("shared-identity:" + ident)
    # Before the #437 release the baseline recorded the site-wide homepage graph
    # (schema-url), so production must still show it. After release, production
    # must keep those entities on the homepage only.
    pre_release = "schema-url" in baseline
    for ident, typ in [(HOME_PAGE, "WebPage"), (HOME_APP, "WebApplication")]:
        a, b = identified(p, ident), identified(c, ident)
        if pre_release or path == "/":
            if len(a) != 1 or a[0].get("@type") != typ:
                failures.append("production-scope-evidence:" + ident)
        elif a:
            failures.append("production-homepage-entity-leak:" + ident)
        if path == "/":
            if len(b) != 1 or b[0].get("@type") != typ or a != b:
                failures.append("homepage-entity:" + ident)
        elif b:
            failures.append("homepage-entity-leak:" + ident)
    for ident, key, target in [
        (ORG, "founder", PERSON), (PERSON, "worksFor", ORG), (WEBSITE, "publisher", ORG),
        (HOME_PAGE, "isPartOf", WEBSITE), (HOME_PAGE, "about", ORG), (HOME_APP, "provider", ORG),
    ]:
        if ident in HOME_IDS and path != "/":
            continue
        found = identified(c, ident)
        if len(found) != 1 or found[0].get(key) != {"@id": target}:
            failures.append("relationship:" + ident + ":" + key)
    price_flags = []
    for row in production["offers"]:
        if not row["legacy_price_flag"]:
            continue
        owner = row["owner"] or {}
        inherited = (
            path != "/" and owner.get("id") == HOME_APP
            and row["offer"].get("price") in ("9.99", 9.99)
            and row["offer"].get("priceCurrency") == "USD"
        )
        price_flags.append({
            **row, "classification": "mis-scoped-homepage-offer" if inherited else "unresolved"
        })
        if not inherited:
            failures.append("unexplained-production-offer-flag")
    if "price" in baseline and not price_flags:
        failures.append("historical-price-flag-not-reproduced")
    if "schema-url" in baseline and "schema-url" not in production["scanner"]["issues"]:
        failures.append("historical-schema-url-not-reproduced")
    # This checks the actual labeled offer, not an unrelated occurrence of 9.99.
    for html, name in [(before_html, "production"), (after_html, "candidate")]:
        if path == "/book":
            text = re.sub(r"<!--.*?-->", "", html, flags=re.S)
            if not re.search(r'<span>\s*DIRECT eBOOK\s*</span>\s*<strong>\s*\$9\.99\s*</strong>', text, re.I):
                failures.append(name + ":direct-ebook-visible-price")
        if path == "/":
            if not re.search(r'\bid=["\x27]resume-start["\x27]', html):
                failures.append(name + ":resume-anchor")
            visible = Page()
            visible.feed(html)
            text = normalize(" ".join(visible.text))
            if "see your preview before you pay · $9.99 one-time to unlock" not in text:
                failures.append(name + ":resume-unlock-visible-price")
    if path == "/":
        app = identified(c, HOME_APP)
        if len(app) != 1 or app[0].get("url") != SITE + "/#resume-start":
            failures.append("candidate-resume-app-url")
        if len(app) != 1 or app[0].get("offers", {}).get("price") != "9.99" or app[0].get("offers", {}).get("priceCurrency") != "USD":
            failures.append("candidate-resume-app-price")
    if path == "/book":
        book = identified(c, SITE + "/book#book")
        editions = identified(list(nodes(book)), SITE + "/book#direct-ebook")
        if len(editions) != 1:
            failures.append("candidate-direct-ebook-schema-missing")
        else:
            offer = editions[0].get("offers", {})
            if offer.get("price") != "9.99" or offer.get("priceCurrency") != "USD":
                failures.append("candidate-direct-ebook-schema-price")
            if offer.get("url") != SITE + "/book#availability" or offer.get("seller") != {"@id": ORG}:
                failures.append("candidate-direct-ebook-schema-relationship")
            if not re.search(r'\bid=["\x27]availability["\x27]', after_html):
                failures.append("candidate-book-availability-anchor")
    return {"failures": sorted(set(failures)), "price_flag_details": price_flags}


def main():
    # Post-release baseline. production-2026-12-16.json keeps the pre-release scan.
    baseline = json.loads((ROOT / BASELINE).read_text())
    report = {"utc": datetime.now(timezone.utc).isoformat(), "routes": {}}
    for path, old in baseline["pages"].items():
        if path in ("/robots.txt", "/sitemap.xml"):
            continue  # The unchanged strict audit covers both inventories.
        try:
            p, ph = capture(SITE, path)
            c, ch = capture("http://127.0.0.1:5173", path)
            result = compare(path, p, c, ph, ch, old.get("issues", []))
            report["routes"][path] = {"production": p, "candidate": c, **result}
        except (OSError, ValueError, TypeError) as exc:
            report["routes"][path] = {"failures": [type(exc).__name__ + ": " + str(exc)]}
    # Resolve pure local @id references across the entire candidate inventory.
    all_nodes = [node for row in report["routes"].values()
                 for node in nodes(row.get("candidate", {}).get("entities", []))]
    defined = {n["@id"] for n in all_nodes if "@id" in n and "@type" in n}
    for row in report["routes"].values():
        for node in nodes(row.get("candidate", {}).get("entities", [])):
            ref = node.get("@id")
            if (isinstance(ref, str) and ref.startswith(SITE + "/")
                    and set(node) == {"@id"} and ref not in defined):
                row["failures"].append("unresolved-local-id:" + ref)
    report["ok"] = bool(report["routes"]) and not any(
        row["failures"] for row in report["routes"].values()
    )
    output = Path(sys.argv[1])
    output.write_text(json.dumps(report, indent=2, ensure_ascii=False))
    for path, row in report["routes"].items():
        print(json.dumps({"path": path, "failures": row["failures"],
                          "price_flag_details": row.get("price_flag_details", [])}, ensure_ascii=False))
    print("ECGF-AEO-003 evidence comparison:", "PASS" if report["ok"] else "HOLD")
    return int(not report["ok"])


if __name__ == "__main__":
    sys.exit(main())
