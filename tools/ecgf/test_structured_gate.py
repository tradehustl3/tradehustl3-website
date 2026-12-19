"""Offline fixtures for the raw-graph gate. No production calls."""
import json
import unittest
from unittest.mock import patch

from structured_gate import capture, compare, SITE, ORG, PERSON, WEBSITE, HOME_PAGE, HOME_APP


def entity(kind, ident, **fields):
    return {"@type": kind, "@id": ident, **fields}


def ref(ident):
    return {"@id": ident}


def graph(*items):
    return {"@context": "https://schema.org", "@graph": list(items)}


def html(path, docs, body="Contact support"):
    return (
        '<link rel="canonical" href="' + SITE + path + '">'
        + "".join('<script type="application/ld+json">' + json.dumps(d) + '</script>' for d in docs)
        + "<main>" + body + "</main>"
    )


class StructuredGateTests(unittest.TestCase):
    def setUp(self):
        self.path = "/contact"
        self.shared = [
            entity("Organization", ORG, founder=ref(PERSON)),
            entity("Person", PERSON, worksFor=ref(ORG)),
            entity("WebSite", WEBSITE, publisher=ref(ORG)),
        ]
        self.home = [
            entity("WebPage", HOME_PAGE, url=SITE, isPartOf=ref(WEBSITE), about=ref(ORG)),
            entity("WebApplication", HOME_APP, url=SITE + "/#resume-start",
                   provider=ref(ORG), offers={"@type": "Offer", "price": "9.99", "priceCurrency": "USD"}),
        ]
        self.local = entity("WebPage", SITE + "/contact#page", url=SITE + "/contact")

    def result(self, prod_docs, cand_docs, body="Contact support", baseline=("schema-url", "price")):
        ph = html(self.path, prod_docs, body)
        ch = html(self.path, cand_docs, body)
        with patch("structured_gate.fetch", side_effect=[(200, ph, ""), (200, ch, "")]):
            p, _ = capture(SITE, self.path)
            c, _ = capture("http://127.0.0.1:5173", self.path)
        return compare(self.path, p, c, ph, ch, list(baseline))

    def test_only_expected_scope_removed(self):
        r = self.result([graph(*self.shared, *self.home), graph(self.local)],
                        [graph(*self.shared), graph(self.local)])
        self.assertEqual(r["failures"], [])
        self.assertEqual(len(r["price_flag_details"]), 1)
        self.assertEqual(r["price_flag_details"][0]["classification"], "mis-scoped-homepage-offer")

    def test_legitimate_route_graph_removal_fails(self):
        r = self.result([graph(*self.shared, *self.home), graph(self.local)],
                        [graph(*self.shared)])
        self.assertIn("unexpected-entity-difference", r["failures"])

    def test_shared_identity_mutation_fails(self):
        changed = [{**self.shared[0], "name": "changed"}, *self.shared[1:]]
        r = self.result([graph(*self.shared, *self.home), graph(self.local)],
                        [graph(*changed), graph(self.local)])
        self.assertIn("shared-identity:" + ORG, r["failures"])

    def test_unrelated_offer_flag_is_not_waived(self):
        local = {**self.local, "offers": {"@type": "Offer", "price": "19.99", "priceCurrency": "USD"}}
        r = self.result([graph(*self.shared, *self.home), graph(local)],
                        [graph(*self.shared), graph(local)])
        self.assertIn("unexplained-production-offer-flag", r["failures"])
        self.assertIn("candidate-scanner-finding", r["failures"])

    def test_candidate_homepage_leak_fails_even_with_price_in_body(self):
        r = self.result([graph(*self.shared, *self.home)], [graph(*self.shared, *self.home)],
                        body="Contact support $9.99")
        self.assertIn("homepage-entity-leak:" + HOME_APP, r["failures"])
        self.assertIn("homepage-entity-leak:" + HOME_PAGE, r["failures"])

    def test_post_release_clean_production_passes(self):
        r = self.result([graph(*self.shared), graph(self.local)],
                        [graph(*self.shared), graph(self.local)], baseline=())
        self.assertEqual(r["failures"], [])
        self.assertEqual(r["price_flag_details"], [])

    def test_post_release_production_regression_fails(self):
        r = self.result([graph(*self.shared, *self.home), graph(self.local)],
                        [graph(*self.shared), graph(self.local)], baseline=())
        self.assertIn("production-homepage-entity-leak:" + HOME_APP, r["failures"])
        self.assertIn("production-homepage-entity-leak:" + HOME_PAGE, r["failures"])

    def test_post_release_candidate_leak_still_fails(self):
        r = self.result([graph(*self.shared), graph(self.local)],
                        [graph(*self.shared, *self.home), graph(self.local)], baseline=())
        self.assertIn("homepage-entity-leak:" + HOME_APP, r["failures"])
