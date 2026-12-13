"""Offline tests for the parsers in scripts/update.py. Run: python tests/test_update.py"""
import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import update as u  # noqa: E402

RSS = b"""<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>
<item><title>Council OKs Old Town plan</title><link>https://example.com/a</link>
<pubDate>Fri, 11 Dec 2026 16:00:00 GMT</pubDate><description>&lt;p&gt;The Cottonwood City Council voted &lt;b&gt;5-2&lt;/b&gt; on Tuesday. Read on...&lt;/p&gt;</description></item>
<item><title>Sedona parking update</title><link>https://example.com/b</link><description>Sedona only.</description></item>
<item><title>No link item</title></item></channel></rss>"""

CIVIC = b"""<?xml version="1.0"?><rss version="2.0" xmlns:calendar="https://www.civicplus.com/rss/calendar"><channel><title>c</title>
<item><title>Breakfast with Santa</title><link>https://cottonwoodaz.gov/Calendar.aspx?EID=1987</link>
<calendar:EventDates>December 19, 2026</calendar:EventDates><calendar:EventTimes>8:00 AM - 10:00 AM</calendar:EventTimes>
<calendar:Location>Rec Center</calendar:Location></item></channel></rss>"""

ICS = b"""BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//t//EN
BEGIN:VEVENT
UID:1
DTSTAMP:20261201T000000Z
DTSTART;TZID=America/Phoenix:20261218T180000
DTEND;TZID=America/Phoenix:20261218T200000
SUMMARY:Library Advisory Board Meeting
LOCATION:Library
END:VEVENT
BEGIN:VEVENT
UID:2
DTSTAMP:20261201T000000Z
DTSTART;TZID=America/Phoenix:20261211T160000
DTEND;TZID=America/Phoenix:20261211T200000
RRULE:FREQ=WEEKLY;COUNT=4
SUMMARY:Farmers Market
END:VEVENT
BEGIN:VEVENT
UID:3
DTSTAMP:20261201T000000Z
DTSTART;VALUE=DATE:20261224
DTEND;VALUE=DATE:20261225
SUMMARY:Christmas Eve observed - offices closed
END:VEVENT
END:VCALENDAR
"""

OSM = {"elements": [
    {"type": "node", "id": 1, "lat": 34.74, "lon": -112.0, "tags": {"name": "Pizza Place", "amenity": "restaurant", "addr:housenumber": "1", "addr:street": "Main St", "phone": "555", "website": "https://pizza.example"}},
    {"type": "way", "id": 2, "center": {"lat": 34.7, "lon": -112.0}, "tags": {"name": "Riverfront Park", "leisure": "park"}},
    {"type": "node", "id": 3, "lat": 0, "lon": 0, "tags": {"name": "Pizza Place", "amenity": "restaurant"}},
    {"type": "node", "id": 4, "lat": 0, "lon": 0, "tags": {"amenity": "restaurant"}},
    {"type": "node", "id": 5, "lat": 0, "lon": 0, "tags": {"name": "Mystery", "man_made": "tower"}},
]}


HTML = b"""<html><head><script type="application/ld+json">{"@context":"https://schema.org","@type":"ItemList","itemListElement":[
{"@type":"ListItem","url":"https://www.verdenews.com/news/local/ld-story/article_9.html","name":"Council approves new Riverfront trail funding"}]}</script>
<style>.x{color:red}</style></head><body>
<nav><a href="/news/">News</a><a href="/news/local/">Local</a><a href="/news/local/page/2/">Older stories from this section</a></nav>
<article><a href="/news/local/cottonwood-council-votes-on-old-town-plan/article_abc.html"><h2>Cottonwood council votes on Old Town plan</h2></a>
<time datetime="2026-12-11T14:30:00-07:00">Dec 11</time></article>
<article><a href="/news/local/clarkdale-school-board-meets-tuesday/article_def.html" title="x">Clarkdale school board meets Tuesday to discuss budget</a></article>
<a href="/news/local/cottonwood-council-votes-on-old-town-plan/article_abc.html">Read more about this story here today</a>
<a href="https://other.example.com/news/local/outside-story-with-a-long-title-here/article_z.html">Outside site story with a long headline</a>
<a href="/sports/football-team-wins/article_s.html">Football team wins big in playoff opener</a>
<a href="/news/local/short/article_q.html">Short</a>
<script>var a = "<a href='/news/local/fake-in-script-should-be-ignored-entirely/article_f.html'>fake fake fake fake fake fake</a>";</script>
</body></html>"""

FORM = "### Event name\n\nHoliday Lights Walk\n\n### Date (YYYY-MM-DD)\n\n2026-12-20\n\n### Start time\n\n6:00 PM\n\n### End time\n\n_No response_\n\n### Link\n\njavascript:alert(1)\n"


def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond:
        check.failed += 1


check.failed = 0

n = u.parse_news(RSS, {"name": "Paper", "category": "local"})
check("news: parses 2 linked items", len(n) == 2)
check("news: html stripped, 'Read on' removed", n[0]["summary"] == "The Cottonwood City Council voted 5-2 on Tuesday.")
n2 = u.parse_news(RSS, {"name": "Paper", "must_match": ["cottonwood"]})
check("news: must_match filters Sedona item", [i["title"] for i in n2] == ["Council OKs Old Town plan"])
check("news: published converted to Arizona time", n[0]["published"].startswith("2026-12-11T09:00"))

c = u.parse_civicplus_events(CIVIC, {"name": "City", "link": "x"})
check("civicplus: one event with ISO date", len(c) == 1 and c[0]["date"] == "2026-12-19" and c[0]["time"].startswith("8:00 AM"))

ev = u.parse_ics(ICS, {"name": "City", "link": "https://c"}, dt.date(2026, 12, 11), dt.date(2027, 3, 1))
titles = sorted(e["title"] for e in ev)
check("ics: recurring event expands to 4", titles.count("Farmers Market") == 4)
lib = [e for e in ev if e["title"].startswith("Library")][0]
check("ics: time range formatted", lib["time"] == "6:00 PM – 8:00 PM" and lib["category"] == "Government")
cl = [e for e in ev if e["title"].startswith("Christmas")][0]
check("ics: all-day event keeps date, no end_date", cl["date"] == "2026-12-24" and cl["end_date"] is None and cl["category"] == "Closures")

pl = u.parse_overpass(OSM, u.CFG["places"]["categories"])
check("overpass: dedupes, drops unnamed and uncategorised", sorted(p["name"] for p in pl) == ["Pizza Place", "Riverfront Park"])
check("overpass: category + address", {p["name"]: p["category"] for p in pl}["Riverfront Park"] == "parks" and pl[1]["address"] == "1 Main St")
q = u.overpass_query(u.CFG["places"])
check("overpass: query has bbox and out", "34.69,-112.06,34.78,-111.93" in q and q.strip().endswith("out center tags;"))

f = u.parse_issue_form(FORM)
check("issue form: fields parsed", f["event name"] == "Holiday Lights Walk" and f["end time"] == "")
se = u.submission_to_event(f, "https://github.com/o/r/issues/1")
check("submission: valid event, unsafe link replaced", se and se["date"] == "2026-12-20" and se["url"].startswith("https://github.com"))
check("submission: bad date rejected", u.submission_to_event({"event name": "X", "date (yyyy-mm-dd)": "soon"}, "u") is None)
check("time_to_24 sorts", u.time_to_24("6:00 PM") == "18:00" and u.time_to_24("12:00 AM") == "00:00" and u.time_to_24("") == "99:99")

hs = {"name": "VI", "url": "https://www.verdenews.com/news/local/", "link_pattern": "/news/local/", "min_title_chars": 25}
h = u.parse_html_news(HTML, hs)
ht = [i["title"] for i in h]
check("html: finds the 3 real stories", len(h) == 3)
check("html: keeps JSON-LD story first", ht[0] == "Council approves new Riverfront trail funding")
check("html: skips menu, pagination, short, off-site and off-section links", not any(x in " ".join(ht) for x in ("Older stories", "Outside site", "Football", "Short")))
check("html: ignores links inside script tags", not any("fake" in x for x in ht))
check("html: dedupes repeated article link", sum("Old Town" in x for x in ht) == 1)
check("html: reads <time datetime> into Arizona time", [i for i in h if "Old Town" in i["title"]][0]["published"].startswith("2026-12-11T14:30"))
check("html: relative links made absolute", all(i["url"].startswith("https://www.verdenews.com/") for i in h))
check("html: must_match filters", [i["title"] for i in u.parse_html_news(HTML, {**hs, "must_match": ["clarkdale"]})] == ["Clarkdale school board meets Tuesday to discuss budget"])
check("html: empty page gives no items", u.parse_html_news(b"<html><body>nothing</body></html>", hs) == [])

sys.exit(1 if check.failed else 0)
