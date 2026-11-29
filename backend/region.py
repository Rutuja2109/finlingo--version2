"""Which courses a learner sees, by country.

A course with no "regions" is shown everywhere. A course that lists regions is shown
only to learners in one of them: Banking Basics teaches RBI rules and the tax course
teaches Indian slabs, so neither is much use to someone in Brazil.

The country comes from the learner's saved profile when they have one, and otherwise
from the X-Country header the app sends (it reads the device region, the same way
X-Lang carries the language). When we do not know the country we show everything, so
a missing header never hides a course from anyone.
"""
import re

CODE = re.compile(r"^[A-Z]{2}$")


def clean(code) -> str:
    """'in' -> 'IN'; anything that is not a two-letter country code -> ''."""
    c = str(code or "").strip().upper()
    return c if CODE.match(c) else ""


def pick_country(request=None, user=None) -> str:
    """The learner's country: their saved choice first, then the device region."""
    saved = clean(user.get("country")) if isinstance(user, dict) else ""
    if saved:
        return saved
    return clean(request.headers.get("X-Country")) if request is not None else ""


def course_filter(country: str = "") -> dict:
    """Mongo clause for the courses this country may see, hidden ones already excluded."""
    base = {"hidden": {"$ne": True}}
    if not country:
        return base
    return {
        **base,
        "$or": [
            {"regions": {"$exists": False}},
            {"regions": None},
            {"regions": {"$size": 0}},
            {"regions": country},
        ],
    }
