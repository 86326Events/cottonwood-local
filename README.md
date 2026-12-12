# Cottonwood Local

A community news, events and directory site for Cottonwood, Arizona, modeled on small-town portals like The Bourbs (bourbonnaisillinois.com). It updates itself: no one has to type in news, events or listings.

Cost: $0 (GitHub Pages, GitHub Actions, OpenStreetMap, National Weather Service, Buttondown free tier).

## What runs automatically

| Every | What happens |
|---|---|
| 3 hours | Reads the City of Cottonwood news, alerts and calendar feeds, two local newspaper feeds, and the NWS forecast and weather alerts. Merges them into `site/data/*.json`, commits the change and redeploys the site. |
| Day, 6:00 AM Arizona | Builds the morning newsletter from that data, saves it to the archive, and creates it in Buttondown (as a draft until you turn on auto-send). |
| Week | Refreshes the directory (restaurants, parks, schools, churches, gyms, shops, lodging, health, services) from OpenStreetMap. |
| Submission | When a maintainer adds the `approved` label to an event or listing issue, the site rebuilds within minutes and publishes it. |

If a source breaks, its last good items stay on the site and the failure shows in the Actions run summary and `site/data/status.json`. The `pip install` + Python script has no other moving parts.

## Set it up (about 15 minutes)

1. **Create a GitHub repository** (public) and push this folder to the `main` branch.
2. **Settings → Pages → Source: GitHub Actions.** The first run deploys the site at `https://<you>.github.io/<repo>/`.
3. **Edit `site/site.json`:** set `github_repo` to `"you/repo"` (turns on the submission forms) and `buttondown_username` to your Buttondown username (turns on the signup form).
4. **Newsletter sending:** create a free account at buttondown.com, then add the repo secret `BUTTONDOWN_API_KEY` (Settings → Secrets and variables → Actions). Each morning an issue appears in Buttondown as a draft. When you trust it, add the repo variable `AUTO_SEND` = `true` to send it automatically.
5. **Create the issue labels** `event`, `listing`, `correction` and `approved`. Only people with write access can apply labels, which is the moderation step.
6. **Run it once:** Actions → "Update data and deploy" → Run workflow, tick "Also build and send today's newsletter" and "Force a places refresh".

Custom domain: add it under Settings → Pages.

## Things to check after the first run

I could not reach cottonwoodaz.gov, the newspapers or api.weather.gov from the build environment, so these were not tested against live servers:

- **Feed URLs** in `config/sources.json` follow the standard CivicPlus and WordPress patterns, but they are unconfirmed. Open the first Actions run summary: the "Source status" table shows which sources returned items. Fix or remove any that say NO. Each source can also be disabled by deleting its entry.
- **Calendar parsing** supports iCalendar (`ics`, including repeating events) and the CivicPlus RSS calendar. If the city's calendar publishes differently, send me the working feed URL and I will adjust the parser.
- **Directory quality** depends on OpenStreetMap coverage. Edit `bbox` in `config/sources.json` to change the area, and add hand-picked entries to `site/data/curated-places.json`.

The parsers themselves are covered by `python tests/test_update.py` (15 checks, offline).

## Files

```
site/                 the website (static, deploys as-is)
  index.html          one page, hash-routed views: #home #news #events #directory #newsletter #submit #about
  assets/             style.css, app.js
  site.json           name, category list, city quick links, GitHub repo, Buttondown username
  data/               JSON the script keeps fresh (news, events, places, weather, alerts, issues, status)
  data/manual-events.json   events you add by hand
  data/recurring.json       standing events (markets, open mics)
  data/curated-places.json  hand-picked directory entries
config/sources.json   every feed and the directory rules
scripts/update.py     the whole automation
.github/workflows/    schedule + deploy
.github/ISSUE_TEMPLATE/  event, listing and correction forms
```

## Rules the site follows

- Stores a headline, a 220-character excerpt and a link for each story. Full articles stay with the publisher.
- Labeled as independent, not affiliated with the City of Cottonwood.
- Submissions publish only after a maintainer applies `approved`.
- No tracking cookies and no accounts.

Rename the site in `site/site.json`, `site/index.html` (title and brand) and `scripts/update.py` (newsletter subject).
