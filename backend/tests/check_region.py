import sys, re
sys.path.insert(0, ".")
import region

COURSES = [
    {"slug": "money-basics"},
    {"slug": "stock-market-basics"},
    {"slug": "bitcoin-and-crypto"},
    {"slug": "banking-basics", "regions": ["IN"]},
    {"slug": "taxes-made-simple", "regions": ["IN"]},
    {"slug": "insurance-basics", "regions": []},
    {"slug": "paison-ki-baat-hindi", "hidden": True},
    {"slug": "old-thing", "regions": None},
]

def matches(doc, f):
    """Tiny stand-in for the Mongo clauses region.course_filter builds."""
    if "hidden" in f and doc.get("hidden", False) is True:
        return False
    if "$or" not in f:
        return True
    for cond in f["$or"]:
        for k, v in cond.items():
            cur = doc.get(k, "__missing__")
            if isinstance(v, dict):
                if "$exists" in v and (cur != "__missing__") == v["$exists"]:
                    return True
                if "$size" in v and isinstance(cur, list) and len(cur) == v["$size"]:
                    return True
            elif cur == v or (isinstance(cur, list) and v in cur):
                # Mongo matches a scalar against an array field when the array contains it.
                return True
    return False

def visible(country):
    f = region.course_filter(country)
    return sorted(c["slug"] for c in COURSES if matches(c, f))

ok = lambda n, c: print(("PASS " if c else "FAIL ") + n) or (0 if c else sys.exit(1))

IN = visible("IN"); US = visible("US"); NONE = visible("")
print("IN  :", IN); print("US  :", US); print("none:", NONE)
ok("hidden course never shows", all("paison-ki-baat-hindi" not in v for v in (IN, US, NONE)))
ok("India sees the India-only courses", "banking-basics" in IN and "taxes-made-simple" in IN)
ok("US does not see the India-only courses", "banking-basics" not in US and "taxes-made-simple" not in US)
ok("global courses show everywhere", all(s in US for s in ("money-basics", "stock-market-basics", "bitcoin-and-crypto")))
ok("empty regions list counts as global", "insurance-basics" in US)
ok("regions: None counts as global", "old-thing" in US)
ok("unknown country falls back to showing everything", len(NONE) == len(COURSES) - 1)
ok("header country is cleaned", region.clean(" br ") == "BR" and region.clean("xyz") == "")

class Req:
    def __init__(self, h): self.headers = h
ok("saved profile country wins over the header",
   region.pick_country(Req({"X-Country": "US"}), {"country": "in"}) == "IN")
ok("header used when the profile has none",
   region.pick_country(Req({"X-Country": "us"}), {}) == "US")
ok("no header and no profile means unknown",
   region.pick_country(Req({}), {}) == "")
print("all region tests passed")
