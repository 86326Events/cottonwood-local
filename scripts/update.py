#!/usr/bin/env python3
"""Refresh every data file behind Cottonwood Local.

Run by GitHub Actions every few hours (see .github/workflows/update.yml).

    python scripts/update.py             refresh news, alerts, events, weather, places, submissions
    python scripts/update.py --digest    ...and build (and optionally send) today's newsletter issue
    python scripts/update.py --offline   no network: rebuild today's issue from the data already on disk

Design rules:
  * One failing source never breaks the run. Its previous items are kept and the failure
    is recorded in site/data/status.json.
  * Headlines are stored with a short excerpt and a link to the publisher, never full articles.
  * Only issues carrying the `approved` label (applied by a repo collaborator) are published.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html
import json
import os
import re
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "site" / "data"
CFG = json.loads((ROOT / "config" / "sources.json").read_text())
TZ = ZoneInfo(CFG.get("timezone", "America/Phoenix"))
UA = "CottonwoodLocal/1.0 (community news aggregator; see repository README)"

# --------------------------------------------------------------------------- helpers


def now() -> dt.datetime:
    return dt.datetime.now(TZ)


def today() -> dt.date:
    return now().date()


def read_json(name: str, default):
    try:
        return json.loads((DATA / f"{name}.json").read_text())
    except Exception:
        return default


def write_json(name: str, obj) -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / f"{name}.json").write_text(json.dumps(obj, indent=1, ensure_ascii=False) + "\n")


def sid(*parts: str) -> str:
    return hashlib.sha1("|".join(parts).encode()).hexdigest()[:10]


_TAG = re.compile(r"<[^>]+>")


def clean(text: str, limit: int = 240) -> str:
    t = html.unescape(_TAG.sub(" ", text or ""))
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"\s*(Read on\.\.\.|Continue reading.*|The post .* appeared first on .*)$", "", t, flags=re.I)
    if len(t) > limit:
        t = t[:limit].rsplit(" ", 1)[0].rstrip(",;:.") + "…"
    return t


def http_url(u: str) -> str:
    return u if re.match(r"^https?://", u or "", re.I) else ""


def fmt_time(d: dt.datetime) -> str:
    return d.strftime("%I:%M %p").lstrip("0")


def time_to_24(label: str) -> str:
    m = re.search(r"(\d{1,2})(?::(\d{2}))?\s*([AP])\.?M", label or "", re.I)
    if not m:
        return "99:99"
    h, mi, ap = int(m.group(1)) % 12, int(m.group(2) or 0), m.group(3).upper()
    return f"{h + (12 if ap == 'P' else 0):02d}:{mi:02d}"


def classify_event(title: str, desc: str = "") -> str:
    t = f"{title} {desc}".lower()
    if re.search(r"offices? closed|holiday observed", t):
        return "Closures"
    if re.search(r"commission|council|board|committee|meeting|hearing|agenda", t):
        return "Government"
    if re.search(r"library|story ?time|paws to read|book club|craft", t):
        return "Library"
    if re.search(r"rec center|recreation|class|fitness|youth|sports|swim|yoga|pickleball", t):
        return "Recreation"
    return "Community"


# --------------------------------------------------------------------------- network


def _requests():
    import requests  # imported lazily so tests and --offline work without network deps

    return requests


def http_get(url: str, accept: str = "*/*", timeout: int = 30) -> bytes:
    r = _requests().get(url, headers={"User-Agent": UA, "Accept": accept}, timeout=timeout)
    r.raise_for_status()
    return r.content


def get_json(url: str):
    return json.loads(http_get(url, accept="application/geo+json, application/json"))


# --------------------------------------------------------------------------- parsers (pure, tested)


def parse_news(raw: bytes | str, src: dict) -> list[dict]:
    import feedparser

    feed = feedparser.parse(raw)
    must = [m.lower() for m in src.get("must_match", [])]
    out = []
    for e in feed.entries[:40]:
        title = clean(e.get("title", ""), 200)
        link = http_url(e.get("link", ""))
        if not title or not link:
            continue
        summary = clean(e.get("summary") or e.get("description") or "", 220)
        if must and not any(m in f"{title} {summary}".lower() for m in must):
            continue
        pub = None
        tm = e.get("published_parsed") or e.get("updated_parsed")
        if tm:
            pub = dt.datetime(*tm[:6], tzinfo=dt.timezone.utc).astimezone(TZ).isoformat(timespec="minutes")
        out.append(
            {
                "id": sid(link),
                "title": title,
                "url": link,
                "source": src["name"],
                "category": src.get("category", "local"),
                "published": pub,
                "summary": summary,
            }
        )
    return out


class _LinkCollector:
    """Collects <a href> links with their visible text, plus any <time datetime> and JSON-LD seen
    on the page. Uses only the standard library so the workflow needs no extra packages."""

    def __init__(self):
        from html.parser import HTMLParser

        outer = self
        self.links, self.jsonld = [], []
        self._a = None
        self._ld = None
        self._skip = 0

        class P(HTMLParser):
            def handle_starttag(self, tag, attrs):
                a = dict(attrs)
                if tag in ("script", "style", "noscript"):
                    if tag == "script" and "ld+json" in (a.get("type") or ""):
                        outer._ld = []
                    else:
                        outer._skip += 1
                elif tag == "a" and a.get("href"):
                    outer._a = {"href": a["href"], "text": [], "title": a.get("title") or a.get("aria-label") or "", "date": ""}
                elif tag == "time" and outer._a is not None:
                    outer._a["date"] = a.get("datetime", "")
                elif tag == "time" and a.get("datetime") and outer.links and not outer.links[-1]["date"]:
                    outer.links[-1]["date"] = a["datetime"]  # date shown right after the headline link
                elif tag == "img" and outer._a is not None and a.get("alt"):
                    outer._a["title"] = outer._a["title"] or a["alt"]

            def handle_endtag(self, tag):
                if tag == "script" and outer._ld is not None:
                    outer.jsonld.append("".join(outer._ld))
                    outer._ld = None
                elif tag in ("script", "style", "noscript"):
                    outer._skip = max(0, outer._skip - 1)
                elif tag == "a" and outer._a is not None:
                    outer._a["text"] = re.sub(r"\s+", " ", " ".join(outer._a["text"])).strip()
                    outer.links.append(outer._a)
                    outer._a = None

            def handle_data(self, data):
                if outer._ld is not None:
                    outer._ld.append(data)
                elif outer._a is not None and not outer._skip:
                    outer._a["text"].append(data)

        self.parser = P(convert_charrefs=True)


def parse_html_news(raw: bytes | str, src: dict) -> list[dict]:
    """Read headlines straight from a news section page (for sites with no RSS feed).

    src keys: url (page), link_pattern (regex an article URL must match), min_title_chars (default 25),
    must_match (optional words the headline must contain).
    Order on the page is kept. Publication dates are read when the page exposes them, otherwise left
    empty and filled with the first-seen date by refresh_news().
    """
    from urllib.parse import urljoin, urlparse

    text = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else raw
    pat = re.compile(src.get("link_pattern", r"."))
    min_chars = int(src.get("min_title_chars", 25))
    must = [m.lower() for m in src.get("must_match", [])]
    base = src["url"]
    host = urlparse(base).netloc.replace("www.", "")

    c = _LinkCollector()
    c.parser.feed(text)
    c.parser.close()

    cands = []  # (title, url, date)
    for blob in c.jsonld:  # structured data first: it carries real dates
        try:
            data = json.loads(blob)
        except Exception:  # noqa: BLE001
            continue
        stack = data if isinstance(data, list) else [data]
        while stack:
            d = stack.pop(0)
            if not isinstance(d, dict):
                continue
            for k in ("itemListElement", "@graph", "mainEntity"):
                v = d.get(k)
                if isinstance(v, list):
                    stack += v
                elif isinstance(v, dict):
                    stack.append(v)
            item = d.get("item") if isinstance(d.get("item"), dict) else d
            if item.get("@type") in ("NewsArticle", "Article", "BlogPosting", "ListItem") and (item.get("headline") or item.get("name")) and (item.get("url") or d.get("url")):
                cands.append((item.get("headline") or item.get("name"), item.get("url") or d.get("url"), item.get("datePublished") or ""))
    for a in c.links:
        title = a["text"] if len(a["text"]) >= min_chars else a["title"]
        cands.append((title, a["href"], a["date"]))

    out, seen = [], set()
    for title, href, date in cands:
        title = clean(title or "", 200)
        url = http_url(urljoin(base, (href or "").strip()))
        if not url or len(title) < min_chars or url in seen:
            continue
        if urlparse(url).netloc.replace("www.", "") != host or not pat.search(url):
            continue
        if url.rstrip("/") == base.rstrip("/") or re.search(r"/(page|category|tag|author)/", url):
            continue
        if must and not any(m in title.lower() for m in must):
            continue
        seen.add(url)
        pub = None
        if date:
            try:
                from dateutil import parser as dparse

                d = dparse.parse(date)
                d = d if d.tzinfo else d.replace(tzinfo=TZ)
                pub = d.astimezone(TZ).isoformat(timespec="minutes")
            except Exception:  # noqa: BLE001
                pub = None
        out.append({"id": sid(url), "title": title, "url": url, "source": src["name"], "category": src.get("category", "local"), "published": pub, "summary": ""})
    return out[: int(src.get("max_items", 25))]



def _date_of(s: str):
    from dateutil import parser as dparse

    try:
        return dparse.parse(s, fuzzy=True).date()
    except Exception:
        return None


def parse_civicplus_events(raw: bytes | str, src: dict) -> list[dict]:
    import feedparser

    feed = feedparser.parse(raw)
    out = []
    for e in feed.entries:
        title = clean(e.get("title", ""), 160)
        ds = (e.get("calendar_eventdates") or "").strip()
        parts = re.split(r"\s+(?:-|–|to)\s+", ds)
        start = _date_of(parts[0]) if parts and parts[0] else None
        if not title or not start:
            continue
        end = _date_of(parts[1]) if len(parts) > 1 else None
        loc = clean(e.get("calendar_location") or "", 120)
        out.append(
            {
                "id": sid(title, start.isoformat()),
                "title": title,
                "date": start.isoformat(),
                "end_date": end.isoformat() if end and end > start else None,
                "time": clean(e.get("calendar_eventtimes") or "", 40),
                "location": loc,
                "url": http_url(e.get("link", "")) or src.get("link", ""),
                "source": src["name"],
                "category": classify_event(title),
                "description": clean(e.get("summary") or "", 200),
            }
        )
    return out


def parse_ics(raw: bytes, src: dict, start: dt.date, end: dt.date) -> list[dict]:
    import icalendar
    import recurring_ical_events

    cal = icalendar.Calendar.from_ical(raw)
    out = []
    for ev in recurring_ical_events.of(cal).between(start, end):
        title = clean(str(ev.get("SUMMARY", "")), 160)
        ds = ev.get("DTSTART").dt if ev.get("DTSTART") else None
        if not title or ds is None:
            continue
        de = ev.get("DTEND").dt if ev.get("DTEND") else None
        end_date, time = None, ""
        if isinstance(ds, dt.datetime):
            ds = ds.astimezone(TZ) if ds.tzinfo else ds.replace(tzinfo=TZ)
            date = ds.date()
            time = fmt_time(ds)
            if isinstance(de, dt.datetime):
                de = de.astimezone(TZ) if de.tzinfo else de.replace(tzinfo=TZ)
                if de.date() == date and de > ds:
                    time += f" – {fmt_time(de)}"
                elif de.date() > date:
                    end_date = de.date().isoformat()
        else:
            date = ds
            if isinstance(de, dt.date) and not isinstance(de, dt.datetime):
                last = de - dt.timedelta(days=1)
                if last > date:
                    end_date = last.isoformat()
        desc = clean(str(ev.get("DESCRIPTION", "")), 200)
        out.append(
            {
                "id": sid(title, date.isoformat()),
                "title": title,
                "date": date.isoformat(),
                "end_date": end_date,
                "time": time,
                "location": clean(str(ev.get("LOCATION", "")), 120),
                "url": http_url(str(ev.get("URL", ""))) or src.get("link", ""),
                "source": src["name"],
                "category": classify_event(title, desc),
                "description": desc,
            }
        )
    return out


def parse_tribe(payload: dict, src: dict) -> list[dict]:
    """Events from a WordPress site running The Events Calendar (its public JSON feed)."""
    out, cities = [], [c.lower() for c in src.get("cities", [])]
    for e in payload.get("events", []):
        title, start, end = clean(e.get("title", ""), 160), e.get("start_date") or "", e.get("end_date") or ""
        if not title or not re.match(r"\d{4}-\d\d-\d\d", start):
            continue
        v = e.get("venue") if isinstance(e.get("venue"), dict) else {}
        if cities and clean(v.get("city") or "").lower() not in cities:
            continue
        date, last = start[:10], end[:10]
        time = ""
        if not e.get("all_day"):
            a, b = dt.datetime.fromisoformat(start), dt.datetime.fromisoformat(end or start)
            time = fmt_time(a) + (f" – {fmt_time(b)}" if b.date() == a.date() and b > a else "")
        place = ", ".join(x for x in [clean(v.get("venue") or ""), clean(v.get("address") or ""), clean(v.get("city") or "") if cities else ""] if x)
        out.append({"id": sid(title, date), "title": title, "date": date, "end_date": last if last > date else None, "time": time,
                    "location": place or src.get("place", ""), "url": http_url(e.get("url") or "") or src.get("link", ""),
                    "source": src["name"], "category": src.get("category") or classify_event(title), "description": ""})
    return out


def fetch_tribe(src: dict, start: dt.date, end: dt.date) -> list[dict]:
    items = []
    for page in range(1, 6):
        d = get_json(f"{src['url']}?per_page=50&page={page}&start_date={start}&end_date={end}")
        items += parse_tribe(d, src)
        if page >= int(d.get("total_pages") or 1):
            break
    return items


_COMMON = set("the a an and of at in on for with to from new years year day annual event prescott cottonwood valley quartzsite az arizona".split())


def same_event(a: dict, b: dict) -> bool:
    """Two sites listing one event under slightly different names on the same day."""
    if a["date"] != b["date"] or a.get("source") == b.get("source"):
        return False
    x, y = ({w for w in re.findall(r"[a-z0-9]+", e["title"].lower().replace("’", "").replace("'", "")) if w not in _COMMON} for e in (a, b))
    k = len(x & y)
    return k >= 2 and k / min(len(x), len(y)) >= 0.75


def place_category(tags: dict, rules: dict) -> str | None:
    for cat, pairs in rules.items():
        for key, pattern in pairs:
            if re.fullmatch(pattern, tags.get(key, "")):
                return cat
    return None


def parse_overpass(payload: dict, rules: dict) -> list[dict]:
    out, seen = [], set()
    for el in payload.get("elements", []):
        tags = el.get("tags", {})
        name = tags.get("name", "").strip()
        cat = place_category(tags, rules)
        if not name or not cat or (name.lower(), cat) in seen:
            continue
        seen.add((name.lower(), cat))
        street = " ".join(x for x in [tags.get("addr:housenumber"), tags.get("addr:street")] if x)
        addr = ", ".join(x for x in [street, tags.get("addr:city")] if x)
        c = el.get("center") or el
        out.append(
            {
                "id": sid("osm", str(el.get("id"))),
                "name": name,
                "category": cat,
                "address": addr,
                "phone": tags.get("phone") or tags.get("contact:phone") or "",
                "website": http_url(tags.get("website") or tags.get("contact:website") or ""),
                "hours": tags.get("opening_hours", ""),
                "description": "",
                "lat": c.get("lat"),
                "lon": c.get("lon"),
                "source": "OpenStreetMap",
            }
        )
    out.sort(key=lambda p: (p["category"], p["name"].lower()))
    return out


def overpass_query(cfg: dict) -> str:
    s, w, n, e = cfg["bbox"]
    bbox = f"{s},{w},{n},{e}"
    lines = []
    for pairs in cfg["categories"].values():
        for key, pattern in pairs:
            lines.append(f'  nwr["{key}"~"^({pattern})$"]["name"]({bbox});')
    return "[out:json][timeout:80];\n(\n" + "\n".join(lines) + "\n);\nout center tags;"


def parse_issue_form(body: str) -> dict:
    out = {}
    body = (body or "").replace("\r\n", "\n")
    for m in re.finditer(r"^### (.+?)\n\n(.*?)(?=\n### |\Z)", body, re.S | re.M):
        v = m.group(2).strip()
        out[m.group(1).strip().lower()] = "" if v == "_No response_" else v
    return out


def submission_to_event(f: dict, issue_url: str) -> dict | None:
    date = f.get("date (yyyy-mm-dd)", "") or f.get("date", "")
    title = clean(f.get("event name", ""), 160)
    if not title or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
        return None
    start, end = f.get("start time", ""), f.get("end time", "")
    return {
        "id": sid("sub", title, date),
        "title": title,
        "date": date,
        "end_date": None,
        "time": clean(f"{start} – {end}" if start and end else start, 40),
        "location": clean(f.get("location", ""), 120),
        "url": http_url(f.get("link", "")) or issue_url,
        "source": "Community submission",
        "category": f.get("category", "") or classify_event(title),
        "description": clean(f.get("description", ""), 240),
    }


def submission_to_place(f: dict, issue_url: str) -> dict | None:
    name = clean(f.get("business or place name", "") or f.get("name", ""), 120)
    cat = (f.get("category", "") or "services").lower().strip()
    if not name:
        return None
    return {
        "id": sid("sub", name),
        "name": name,
        "category": cat,
        "address": clean(f.get("address", ""), 140),
        "phone": clean(f.get("phone", ""), 40),
        "website": http_url(f.get("website", "")),
        "hours": clean(f.get("hours", ""), 120),
        "description": clean(f.get("description", ""), 240),
        "lat": None,
        "lon": None,
        "source": "Community submission",
    }


# --------------------------------------------------------------------------- refreshers


def record(status: dict, key: str, ok: bool, count: int = 0, error: str = "") -> None:
    status["sources"][key] = {"ok": ok, "count": count, "error": error[:200], "at": now().isoformat(timespec="minutes")}


def refresh_news(status: dict) -> None:
    old = read_json("news", [])
    fresh, failed = [], set()
    for src in CFG["news"]:
        try:
            raw = http_get(src["url"])
            items = parse_html_news(raw, src) if src.get("type") == "html" else parse_news(raw, src)
            if not items:
                raise ValueError("page parsed but returned no usable items" if src.get("type") == "html" else "feed parsed but returned no usable items")
            if src.get("type") == "html":  # pages often show no dates: use the day we first saw each story
                first_seen = {i["url"]: i.get("published") for i in old}
                for i in items:
                    i["published"] = i["published"] or first_seen.get(i["url"]) or now().isoformat(timespec="minutes")
            fresh += items
            record(status, f"news:{src['name']}", True, len(items))
        except Exception as ex:  # noqa: BLE001 - one bad source must not stop the run
            failed.add(src["name"])
            record(status, f"news:{src['name']}", False, error=str(ex))
    names_ok = {s["name"] for s in CFG["news"]} - failed
    carried = [i for i in old if i.get("source") in failed]
    merged = {i["url"]: i for i in carried + fresh}
    items = sorted(merged.values(), key=lambda i: i.get("published") or "", reverse=True)[:120]
    if items:
        write_json("news", items)


def refresh_alerts(status: dict) -> None:
    alerts = []
    for src in CFG.get("alerts", []):
        try:
            items = parse_news(http_get(src["url"]), {**src, "category": "alert"})
            alerts += [{"title": i["title"], "url": i["url"], "source": src["name"], "severity": "city"} for i in items[:3]]
            record(status, f"alerts:{src['name']}", True, len(items))
        except Exception as ex:  # noqa: BLE001
            record(status, f"alerts:{src['name']}", False, error=str(ex))
    loc = CFG["location"]
    try:
        data = get_json(f"https://api.weather.gov/alerts/active?point={loc['lat']},{loc['lon']}")
        for f in data.get("features", [])[:3]:
            p = f["properties"]
            alerts.append(
                {
                    "title": p.get("headline") or p.get("event", "Weather alert"),
                    "url": f"https://forecast.weather.gov/MapClick.php?lat={loc['lat']}&lon={loc['lon']}",
                    "source": "National Weather Service",
                    "severity": (p.get("severity") or "weather").lower(),
                }
            )
        record(status, "alerts:NWS", True, len(data.get("features", [])))
    except Exception as ex:  # noqa: BLE001
        record(status, "alerts:NWS", False, error=str(ex))
    if alerts or any(s.startswith("alerts:") and v["ok"] for s, v in status["sources"].items()):
        write_json("alerts", alerts)


def refresh_weather(status: dict) -> None:
    loc = CFG["location"]
    try:
        pt = get_json(f"https://api.weather.gov/points/{loc['lat']},{loc['lon']}")
        fc = get_json(pt["properties"]["forecast"])
        periods = [
            {
                "name": p["name"],
                "temp": p["temperature"],
                "unit": p["temperatureUnit"],
                "short": p["shortForecast"],
                "wind": f"{p['windDirection']} {p['windSpeed']}",
                "isDaytime": p["isDaytime"],
            }
            for p in fc["properties"]["periods"][:8]
        ]
        write_json("weather", {"updated": now().isoformat(timespec="minutes"), "periods": periods})
        record(status, "weather:NWS", True, len(periods))
    except Exception as ex:  # noqa: BLE001
        record(status, "weather:NWS", False, error=str(ex))


def fetch_submissions(status: dict) -> tuple[list[dict], list[dict]]:
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if not repo or not token:
        return [], []
    events, places = [], []
    try:
        r = _requests().get(
            f"https://api.github.com/repos/{repo}/issues",
            params={"state": "open", "labels": "approved", "per_page": 100},
            headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json", "User-Agent": UA},
            timeout=30,
        )
        r.raise_for_status()
        for issue in r.json():
            if "pull_request" in issue:
                continue
            labels = {l["name"] for l in issue.get("labels", [])}
            form = parse_issue_form(issue.get("body", ""))
            if "event" in labels:
                e = submission_to_event(form, issue["html_url"])
                if e:
                    events.append(e)
            elif "listing" in labels:
                p = submission_to_place(form, issue["html_url"])
                if p:
                    places.append(p)
        record(status, "submissions:GitHub", True, len(events) + len(places))
    except Exception as ex:  # noqa: BLE001
        record(status, "submissions:GitHub", False, error=str(ex))
    return events, places


def refresh_events(status: dict, submitted: list[dict]) -> None:
    old = read_json("events", [])
    start, end = today(), today() + dt.timedelta(days=180)
    fresh, failed = [], set()
    for src in CFG["events"]:
        key = f"events:{src['name']}:{src['type']}:{src['url'][-24:]}"
        try:
            if src["type"] == "ics":
                items = parse_ics(http_get(src["url"], accept="text/calendar"), src, start, min(end, start + dt.timedelta(days=src.get("days", 180))))
            elif src["type"] == "tribe":
                items = fetch_tribe(src, start, end)
            else:
                items = parse_civicplus_events(http_get(src["url"]), src)
            fresh += items
            record(status, key, True, len(items))
        except Exception as ex:  # noqa: BLE001
            failed.add(src["name"])
            record(status, key, False, error=str(ex))
    # keep old items for a source only when *every* feed of that source failed
    ok_names = {s["name"] for s in CFG["events"]} - failed
    carried = [e for e in old if e.get("source") in failed and e.get("source") not in ok_names]
    manual = read_json("manual-events", [])
    combined = manual + submitted + carried + fresh
    seen, out = set(), []
    for e in sorted(combined, key=lambda e: (e["date"], time_to_24(e.get("time", "")), e["title"].lower())):
        last = e.get("end_date") or e["date"]
        if last < start.isoformat():
            continue
        k = (e["title"].lower(), e["date"])
        if k in seen or any(same_event(e, o) for o in out if o["date"] == e["date"]):
            continue
        seen.add(k)
        out.append(e)
    write_json("events", out[:400])


def refresh_places(status: dict, submitted: list[dict], force: bool) -> None:
    cfg = CFG["places"]
    path = DATA / "places.json"
    # Use the time of the last successful refresh, not the file's modified time: a GitHub
    # checkout stamps every file "now", so a modified-time test would never come due.
    last = status["sources"].get("places:OpenStreetMap", {})
    try:
        due = now() - dt.datetime.fromisoformat(last["at"]) > dt.timedelta(days=cfg["refresh_days"])
    except (KeyError, ValueError):
        due = True
    stale = (not path.exists()) or due or not last.get("ok")
    existing = read_json("places", [])
    osm = [p for p in existing if p.get("source") == "OpenStreetMap"]
    if cfg["enabled"] and (force or stale):
        try:
            r = _requests().post(cfg["overpass_url"], data={"data": overpass_query(cfg)}, headers={"User-Agent": UA}, timeout=120)
            r.raise_for_status()
            osm = parse_overpass(r.json(), cfg["categories"])
            record(status, "places:OpenStreetMap", True, len(osm))
        except Exception as ex:  # noqa: BLE001
            record(status, "places:OpenStreetMap", False, error=str(ex))
    curated = [p for p in read_json("curated-places", [])]
    own = {p["name"].lower() for p in curated + submitted}
    osm = [p for p in osm if p["name"].lower() not in own]
    by_key = {}
    for p in curated + submitted + osm:  # curated and submitted win over OSM duplicates
        by_key.setdefault((p["name"].lower(), p["category"]), p)
    write_json("places", sorted(by_key.values(), key=lambda p: (p["category"], p["name"].lower())))


# --------------------------------------------------------------------------- newsletter


def build_issue() -> dict:
    d = today()
    news = read_json("news", [])
    events = read_json("events", [])
    weather = read_json("weather", {})
    alerts = read_json("alerts", [])
    cutoff = (now() - dt.timedelta(days=3)).isoformat()
    recent = [n for n in news if (n.get("published") or "") >= cutoff]
    rest = [n for n in news if n not in recent]
    picked_news = (recent + rest)[:6]
    horizon = (d + dt.timedelta(days=7)).isoformat()
    upcoming = [e for e in events if e["date"] >= d.isoformat() or (e.get("end_date") or "") >= d.isoformat()]
    week = [e for e in upcoming if e["date"] <= horizon][:8] or upcoming[:5]
    wx = ""
    if weather.get("periods"):
        p = weather["periods"][0]
        wx = f"{p['name']}: {p['temp']}°{p['unit']}, {p['short']}."
    subject = f"Cottonwood Local · {d.strftime('%A, %b')} {d.day}"
    md = [f"Good morning, Cottonwood. Here is what is happening for {d.strftime('%A, %B')} {d.day}.", ""]
    if wx:
        md += [f"**Weather.** {wx}", ""]
    for a in alerts[:2]:
        md.append(f"**Alert:** [{a['title']}]({a['url']})")
    if alerts:
        md.append("")
    md.append("## In the news")
    md += [f"- [{n['title']}]({n['url']}) ({n['source']})" for n in picked_news] or ["- Nothing new yet."]
    md += ["", "## This week"]
    for e in week:
        when = dt.date.fromisoformat(e["date"]).strftime("%a %b ") + str(dt.date.fromisoformat(e["date"]).day)
        extra = " · ".join(x for x in [e.get("time"), e.get("location")] if x)
        md.append(f"- **{when}** [{e['title']}]({e['url']})" + (f" · {extra}" if extra else ""))
    if not week:
        md.append("- No events listed.")
    md += ["", "Know of an event or a business we are missing? Submit it on the site and it will show up in the next issue."]
    return {
        "date": d.isoformat(),
        "subject": subject,
        "weather": wx,
        "alerts": alerts[:2],
        "news": [{k: n[k] for k in ("title", "url", "source", "summary")} for n in picked_news],
        "events": [{k: e.get(k, "") for k in ("title", "date", "time", "location", "url")} for e in week],
        "markdown": "\n".join(md),
    }


def save_issue(issue: dict) -> None:
    issues = [i for i in read_json("issues", []) if i["date"] != issue["date"]]
    write_json("issues", sorted(issues + [issue], key=lambda i: i["date"], reverse=True)[:60])


def send_issue(issue: dict, status: dict) -> None:
    key = os.environ.get("BUTTONDOWN_API_KEY")
    if not key:
        record(status, "newsletter:Buttondown", False, error="BUTTONDOWN_API_KEY not set; issue saved to archive only")
        return
    auto = os.environ.get("AUTO_SEND", "").lower() == "true"
    try:
        r = _requests().post(
            "https://api.buttondown.com/v1/emails",
            headers={"Authorization": f"Token {key}", "User-Agent": UA},
            json={"subject": issue["subject"], "body": issue["markdown"], "status": "about_to_send" if auto else "draft"},
            timeout=30,
        )
        r.raise_for_status()
        record(status, "newsletter:Buttondown", True, 1, "sent" if auto else "saved as draft (set AUTO_SEND=true to send automatically)")
    except Exception as ex:  # noqa: BLE001
        record(status, "newsletter:Buttondown", False, error=str(ex))


# --------------------------------------------------------------------------- main


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--offline", action="store_true", help="skip network; rebuild today's issue from stored data")
    ap.add_argument("--digest", action="store_true", help="build and send today's newsletter issue")
    ap.add_argument("--places", action="store_true", help="force a places refresh")
    args = ap.parse_args()

    status = read_json("status", {"sources": {}})
    status["updated"] = now().isoformat(timespec="minutes")

    if not args.offline:
        refresh_news(status)
        refresh_alerts(status)
        refresh_weather(status)
        sub_events, sub_places = fetch_submissions(status)
        refresh_events(status, sub_events)
        refresh_places(status, sub_places, args.places)

    if args.digest or args.offline:
        issue = build_issue()
        save_issue(issue)
        if args.digest and not args.offline:
            send_issue(issue, status)

    if not args.offline:
        write_json("status", status)
        bad = {k: v["error"] for k, v in status["sources"].items() if not v["ok"]}
        summary = os.environ.get("GITHUB_STEP_SUMMARY")
        if summary:
            with open(summary, "a") as fh:
                fh.write("### Source status\n\n| Source | OK | Items | Note |\n|---|---|---|---|\n")
                for k, v in status["sources"].items():
                    fh.write(f"| {k} | {'yes' if v['ok'] else 'NO'} | {v['count']} | {v['error']} |\n")
        for k, e in bad.items():
            print(f"WARN {k}: {e}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
