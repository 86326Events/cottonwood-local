/* Cottonwood Local front end. Reads the JSON files in /data that scripts/update.py keeps fresh. */
(function () {
  'use strict';
  var TZ = 'America/Phoenix';
  var D = { site: {}, news: [], events: [], places: [], weather: null, alerts: [], issues: [], status: {}, recurring: [] };
  var ST = { evRange: '7', evCat: 'All', newsSrc: 'All', dirCat: 'all', dirQ: '' };
  var VIEWS = ['home', 'news', 'events', 'directory', 'newsletter', 'submit', 'about'];

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : '#'; }

  /* ---------- dates (all in Arizona time, which has no daylight saving) ---------- */
  function todayISO() { return new Date().toLocaleDateString('en-CA', { timeZone: TZ }); }
  function addDays(iso, n) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
  function fmt(iso, o) { return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, o)); }
  function fmtStamp(iso) { try { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: TZ }); } catch (e) { return ''; } }
  function endOf(e) { return e.end_date || e.date; }

  function upcoming() { var t = todayISO(); return D.events.filter(function (e) { return endOf(e) >= t; }); }

  /* ---------- pieces ---------- */
  function subForm(id) {
    return '<form class="sub" data-sub novalidate>' +
      '<label class="visually" for="' + id + '" style="position:absolute;left:-999px">Email address</label>' +
      '<input id="' + id + '" type="email" required autocomplete="email" placeholder="you@example.com">' +
      '<input class="hp" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-999px">' +
      '<button class="btn" type="submit">Subscribe free</button>' +
      '<p class="msg" role="status"></p></form>';
  }
  function evRow(e) {
    var t = todayISO(), ongoing = e.date < t;
    var dd = ongoing ? t : e.date;
    var meta = [e.time, e.location].filter(Boolean).map(esc).join(' · ');
    var through = e.end_date && e.end_date !== e.date ? '<span class="pill now">Through ' + esc(fmt(e.end_date, { month: 'short', day: 'numeric' })) + '</span>' : '';
    return '<li class="ev"><div class="d"><i>' + esc(fmt(dd, { month: 'short' })) + '</i><b>' + esc(fmt(dd, { day: 'numeric' })) + '</b></div>' +
      '<div><h3><a href="' + esc(safe(e.url)) + '" target="_blank" rel="noopener">' + esc(e.title) + '</a></h3>' +
      '<div class="meta">' + (meta || esc(fmt(dd, { weekday: 'long' }))) + '</div>' +
      '<div class="meta"><span class="pill">' + esc(e.category || 'Community') + '</span>' + through + '</div></div></li>';
  }
  function newsCard(n) {
    return '<article class="card"><h3><a href="' + esc(safe(n.url)) + '" target="_blank" rel="noopener">' + esc(n.title) + '</a></h3>' +
      (n.summary ? '<p>' + esc(n.summary) + '</p>' : '') +
      '<div class="src"><span class="badge">' + esc(n.source) + '</span>' + (n.published ? '<span>' + esc(fmtStamp(n.published)) + '</span>' : '') + '</div></article>';
  }
  function placeCard(p) {
    var cat = (D.site.categories || []).filter(function (c) { return c.id === p.category; })[0];
    var rows = [];
    if (p.address) rows.push(esc(p.address));
    if (p.phone) rows.push(esc(p.phone));
    if (p.hours) rows.push(esc(p.hours));
    var map = '';
    if (p.lat != null && p.lon != null) map = 'https://www.openstreetmap.org/?mlat=' + p.lat + '&mlon=' + p.lon + '#map=18/' + p.lat + '/' + p.lon;
    else map = 'https://www.openstreetmap.org/search?query=' + encodeURIComponent((p.address && p.address.indexOf('AZ') > -1 ? p.address : (p.address || p.name) + ', Cottonwood, AZ'));
    if (map) rows.push('<a href="' + esc(map) + '" target="_blank" rel="noopener">View on map ↗</a>');
    return '<article class="card place"><h3>' + '<a href="' + esc(p.website ? safe(p.website) : map) + '" target="_blank" rel="noopener">' + esc(p.name) + '</a></h3>' +
      (p.description ? '<p>' + esc(p.description) + '</p>' : '') +
      rows.map(function (r) { return '<div class="row">' + r + '</div>'; }).join('') +
      '<div class="src"><span class="pill">' + esc(cat ? cat.label : p.category) + '</span><span class="badge">' + esc(p.source) + '</span></div></article>';
  }
  function head(eyebrow, title, sub, more) {
    return '<div class="head"><div><span class="eyebrow">' + esc(eyebrow) + '</span><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' + (more || '') + '</div>';
  }
  function chips(items, current, act) {
    return '<div class="chips" role="group">' + items.map(function (i) {
      return '<button type="button" class="chip" data-act="' + act + '" data-v="' + esc(i.v) + '" aria-pressed="' + (i.v === current) + '">' + esc(i.l) + (i.n != null ? '<small>' + i.n + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function catCounts() { var c = {}; D.places.forEach(function (p) { c[p.category] = (c[p.category] || 0) + 1; }); return c; }
  function sources(list) { var s = {}; list.forEach(function (x) { s[x.source] = 1; }); return Object.keys(s); }

  /* ---------- views ---------- */
  function home() {
    var t = todayISO(), up = upcoming();
    var wk = up.filter(function (e) { return e.date <= addDays(t, 7); }).slice(0, 6);
    var list = wk.length ? wk : up.slice(0, 5);
    var wx = D.weather && D.weather.periods ? D.weather.periods.slice(0, 2) : [];
    var cc = catCounts();
    var allSources = sources(D.news.concat(D.events, D.places)).length;
    var today = '<aside class="today" aria-label="Today in Cottonwood"><div><span class="eyebrow">Today</span><div class="date">' + esc(fmt(t, { weekday: 'long', month: 'long', day: 'numeric' })) + '</div></div>' +
      (wx.length ? '<div class="wx">' + wx.map(function (p) { return '<div><b>' + esc(p.temp) + '°</b><span>' + esc(p.name) + ': ' + esc(p.short) + '</span></div>'; }).join('') + '</div>' : '') +
      '<div class="counts"><div><b>' + up.length + '</b><span>upcoming events</span></div><div><b>' + D.places.length + '</b><span>places listed</span></div><div><b>' + allSources + '</b><span>sources watched</span></div></div></aside>';
    var hero = '<section class="hero"><div class="wrap"><div><span class="eyebrow">Free weekly newsletter</span><h1>Cottonwood, every morning.</h1>' +
      '<p class="lede">Local news, this week\'s events and a guide to the town, in one email a week. Gathered automatically from the city, local papers and your neighbors.</p>' +
      subForm('sub-hero') + '<ul class="trust"><li>Free</li><li>Every Wednesday</li><li>Unsubscribe anytime</li></ul></div>' + today + '</div></section>';

    var events = '<section class="block"><div class="wrap">' + head('Calendar', "What's on this week", 'City meetings, holiday events and community listings.', '<a class="more" href="#events">All events</a>') +
      (list.length ? '<ul class="evlist">' + list.map(evRow).join('') + '</ul>' : '<p class="muted">No events listed yet. Add one on the <a href="#submit">submit page</a>.</p>') + '</div></section>';

    var n = D.news.slice(0, 5);
    var news = '<section class="block"><div class="wrap">' + head('Headlines', 'Around town', 'Short excerpts from the city and local papers. Each headline opens at the source.', '<a class="more" href="#news">All news</a>') +
      (n.length ? '<div class="lead-grid">' + n.map(newsCard).join('') + '</div>' : '<p class="muted">News appears here after the first automatic update.</p>') + '</div></section>';

    var cats = (D.site.categories || []).map(function (c) {
      return '<button class="cat" data-act="goto-cat" data-v="' + esc(c.id) + '"><b>' + (cc[c.id] || 0) + '</b><span>' + esc(c.label) + '</span></button>';
    }).join('');
    var explore = '<section class="block"><div class="wrap">' + head('Directory', 'Explore by category', 'Restaurants, parks, schools and more, refreshed weekly.', '<a class="more" href="#directory">Open directory</a>') + '<div class="cats">' + cats + '</div></div></section>';

    var links = (D.site.city_links || []).map(function (l) { return '<li><a href="' + esc(safe(l.url)) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a></li>'; }).join('');
    var newcomer = '<section class="block"><div class="wrap two"><div>' + head('New in town', 'Welcome to Cottonwood', 'Quick links to the city services people ask about most. These go to the official City of Cottonwood site.') + '<ul class="links">' + links + '</ul></div>' +
      '<div>' + head('Questions', 'Quick answers') + faq() + '</div></div></section>';

    var feat = D.places.filter(function (p) { return p.featured; });
    var visit = feat.length ? '<section class="block"><div class="wrap">' + head('Visit', 'Places to visit', 'Parks, trails, museums and a scenic railroad, all within a short drive of Cottonwood.', '<a class="more" href="#directory">All places</a>') + '<div class="grid">' + feat.map(placeCard).join('') + '</div></div></section>' : '';
    var cta = '<section class="block"><div class="wrap"><div class="cta"><h2>Never miss what is happening</h2><p>One short email a week with the headlines, the weather and what’s coming up.</p>' + subForm('sub-foot') + '</div></div></section>';
    return hero + events + news + visit + explore + newcomer + cta;
  }

  function faq() {
    var q = [
      ['What is Cottonwood Local?', 'A free guide to Cottonwood, Arizona that collects news, events and local listings in one place. It is independent and is not run by the city.'],
      ['Where does the information come from?', 'Official City of Cottonwood feeds, local newspapers (headline, short excerpt and link only), the National Weather Service, OpenStreetMap and submissions from neighbors. It refreshes automatically every few hours.'],
      ['How do I add an event or a business?', 'Use the Submit page. Submissions are checked by a person before they appear, usually within a day.'],
      ['Does the site track me?', 'The site sets no tracking cookies and has no accounts. If you sign up for the newsletter, your email address goes on a private list that is used only to send it, and every issue has an unsubscribe link.'],
      ['A listing is wrong. How do I fix it?', 'Many directory entries come from OpenStreetMap. Send a correction on the Submit page and we will fix it at the source.']
    ];
    return q.map(function (x) { return '<details class="faq"><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; }).join('');
  }

  function news() {
    var srcs = ['All'].concat(sources(D.news));
    var items = D.news.filter(function (n) { return ST.newsSrc === 'All' || n.source === ST.newsSrc; });
    return '<section class="block"><div class="wrap">' + head('News', 'Local news', 'Headlines gathered from the city and local publishers. Tap a headline to read the full story at the source.') +
      chips(srcs.map(function (s) { return { v: s, l: s }; }), ST.newsSrc, 'news-src') +
      (items.length ? '<div class="grid">' + items.map(newsCard).join('') + '</div>' : '<p class="muted">Nothing here yet.</p>') + '</div></section>';
  }

  function events() {
    var t = todayISO(), up = upcoming();
    var cats = ['All'].concat(Object.keys(up.reduce(function (a, e) { a[e.category || 'Community'] = 1; return a; }, {})).sort());
    var lim = ST.evRange === '7' ? addDays(t, 7) : ST.evRange === '30' ? addDays(t, 30) : '9999-12-31';
    var items = up.filter(function (e) { return e.date <= lim && (ST.evCat === 'All' || (e.category || 'Community') === ST.evCat); });
    var out = '', last = '';
    items.forEach(function (e) {
      var k = e.date < t ? t : e.date;
      if (k !== last) { out += (last ? '</ul>' : '') + '<h3 class="day-h">' + esc(k === t ? 'Today · ' + fmt(k, { weekday: 'long', month: 'short', day: 'numeric' }) : fmt(k, { weekday: 'long', month: 'long', day: 'numeric' })) + '</h3><ul class="evlist">'; last = k; }
      out += evRow(e);
    });
    if (last) out += '</ul>';
    var rec = (D.recurring || []).map(function (r) { return '<li class="ev"><div class="d"><i>Every</i><b>↻</b></div><div><h3>' + esc(r.title) + '</h3><div class="meta">' + [r.when, r.time, r.location].filter(Boolean).map(esc).join(' · ') + '</div><div class="meta">' + esc(r.note || '') + '</div></div></li>'; }).join('');
    return '<section class="block"><div class="wrap">' + head('Calendar', 'Events', 'City meetings, community events and neighbor submissions.', '<a class="btn ghost" href="#submit">Add an event</a>') +
      chips([{ v: '7', l: 'Next 7 days' }, { v: '30', l: 'Next 30 days' }, { v: 'all', l: 'All upcoming' }], ST.evRange, 'ev-range') +
      chips(cats.map(function (c) { return { v: c, l: c }; }), ST.evCat, 'ev-cat') +
      (out || '<p class="muted">No events in this range.</p>') +
      (rec ? '<h3 class="day-h" style="margin-top:2rem">Regular happenings</h3><ul class="evlist">' + rec + '</ul>' : '') + '</div></section>';
  }

  function dirItems() {
    var q = ST.dirQ.trim().toLowerCase();
    return D.places.filter(function (p) {
      return (ST.dirCat === 'all' || p.category === ST.dirCat) && (!q || (p.name + ' ' + (p.address || '') + ' ' + (p.description || '')).toLowerCase().indexOf(q) > -1);
    });
  }
  function dirList() {
    var items = dirItems();
    return items.length ? '<div class="grid">' + items.slice(0, 120).map(placeCard).join('') + '</div>' + (items.length > 120 ? '<p class="muted small" style="margin-top:1rem">Showing 120 of ' + items.length + '. Narrow it with a category or search.</p>' : '') : '<p class="muted">No matches. Try a different category or search.</p>';
  }
  function directory() {
    var cc = catCounts();
    var cs = [{ v: 'all', l: 'All', n: D.places.length }].concat((D.site.categories || []).filter(function (c) { return cc[c.id]; }).map(function (c) { return { v: c.id, l: c.label, n: cc[c.id] }; }));
    return '<section class="block"><div class="wrap">' + head('Directory', 'Places in Cottonwood', 'Curated listings, community submissions and OpenStreetMap data.', '<a class="btn ghost" href="#submit">List a place</a>') +
      '<label for="dir-q" style="position:absolute;left:-999px">Search places</label><input id="dir-q" class="search" type="search" placeholder="Search by name or street" value="' + esc(ST.dirQ) + '">' +
      chips(cs, ST.dirCat, 'dir-cat') + '<div id="dir-list">' + dirList() + '</div></div></section>';
  }

  function issueView(date) {
    var i = D.issues.filter(function (x) { return x.date === date; })[0];
    if (!i) return '<section class="block"><div class="wrap"><p>That briefing was not found. <a href="#newsletter">Back to all briefings</a></p></div></section>';
    return '<section class="block"><div class="wrap"><a href="#newsletter" class="small">← All briefings</a><div class="head" style="margin-top:1rem"><div><span class="eyebrow">' + esc(fmt(i.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })) + '</span><h2>' + esc(i.subject) + '</h2></div></div><div class="issue-body">' +
      (i.weather ? '<p><strong>Weather.</strong> ' + esc(i.weather) + '</p>' : '') +
      (i.alerts && i.alerts.length ? '<p>' + i.alerts.map(function (a) { return '<strong>Alert:</strong> <a href="' + esc(safe(a.url)) + '" target="_blank" rel="noopener">' + esc(a.title) + '</a>'; }).join('<br>') + '</p>' : '') +
      '<div><h3>In the news</h3><ul>' + i.news.map(function (n) { return '<li><a href="' + esc(safe(n.url)) + '" target="_blank" rel="noopener">' + esc(n.title) + '</a> <span class="muted">(' + esc(n.source) + ')</span></li>'; }).join('') + '</ul></div>' +
      '<div><h3>This week</h3><ul>' + i.events.map(function (e) { return '<li><strong>' + esc(fmt(e.date, { weekday: 'short', month: 'short', day: 'numeric' })) + '</strong> <a href="' + esc(safe(e.url)) + '" target="_blank" rel="noopener">' + esc(e.title) + '</a>' + ([e.time, e.location].filter(Boolean).length ? ' <span class="muted">· ' + [e.time, e.location].filter(Boolean).map(esc).join(' · ') + '</span>' : '') + '</li>'; }).join('') + '</ul></div></div></div></section>';
  }
  function newsletter() {
    var past = D.issues.map(function (i) { return '<li><a href="#issue-' + esc(i.date) + '"><span>' + esc(i.subject) + '</span></a></li>'; }).join('');
    return '<section class="block"><div class="wrap two"><div>' + head('Newsletter', 'The weekly email', 'What’s coming up, the weather and local headlines, every Wednesday. We’ll send a link to confirm your address first.') + subForm('sub-nl') + '</div>' +
      '<div>' + head('On the site', 'Daily briefings') + (past ? '<ul class="links">' + past + '</ul>' : '<p class="muted">The first issue appears after the next automatic run.</p>') + '</div></div></section>';
  }

  function ghLink(t) { var r = D.site.github_repo; return r ? 'https://github.com/' + r + '/issues/new?template=' + t : ''; }
  function submit() {
    var ok = !!D.site.github_repo;
    function card(title, text, tpl, label) {
      var u = ghLink(tpl);
      return '<div class="card"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p><div><a class="btn' + (u ? '' : '" aria-disabled="true') + '" ' + (u ? 'href="' + esc(u) + '" target="_blank" rel="noopener"' : 'href="#submit"') + '>' + esc(label) + '</a></div></div>';
    }
    return '<section class="block"><div class="wrap">' + head('Submit', 'Add to Cottonwood Local', 'A person checks every submission, then it publishes automatically within a few hours.') +
      (ok ? '' : '<p class="note" style="margin-bottom:1rem">Submission forms switch on when the site owner adds the GitHub repository name to <code>site/site.json</code> (README, step 3).</p>') +
      '<div class="grid">' + card('Add an event', 'Fundraisers, classes, markets, meetings. Free to post.', 'submit-event.yml', 'Submit an event') +
      card('List a business or place', 'Add a shop, service, park or venue to the directory.', 'submit-listing.yml', 'Submit a listing') +
      card('Report a correction', 'Wrong hours, an old phone number or a closed business.', 'correction.yml', 'Send a correction') + '</div></div></section>';
  }

  function about() {
    var s = D.status && D.status.sources ? D.status.sources : {};
    var rows = Object.keys(s).map(function (k) { var v = s[k]; return '<tr><td>' + esc(k) + '</td><td>' + (v.ok ? 'OK' : 'Failed') + '</td><td>' + esc(v.count) + '</td></tr>'; }).join('');
    return '<section class="block"><div class="wrap"><div class="issue-body">' + head('About', 'How Cottonwood Local works') +
      '<p>A scheduled job runs every few hours. It reads the City of Cottonwood news and calendar feeds, local newspaper feeds, the National Weather Service forecast and alerts, and OpenStreetMap places. Approved neighbor submissions are added to the same data, and a morning briefing is assembled from the result.</p>' +
      '<p>Only headlines, short excerpts and links are stored. Full stories stay with their publishers. Event times and details can change, so confirm with the organizer before you go.</p>' +
      '<p class="note">Cottonwood Local is independent. It is not operated or endorsed by the City of Cottonwood.</p>' +
      (rows ? '<div><h3>Source status</h3><div class="table-wrap"><table class="status"><thead><tr><th>Source</th><th>State</th><th>Items</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' : '') +
      '</div></div></section>';
  }

  /* ---------- chrome ---------- */
  function renderAlerts() {
    var a = (D.alerts || []).slice(0, 2);
    $('#alerts').innerHTML = a.length ? '<div class="alert"><div class="wrap"><span class="tag">Alert</span>' + a.map(function (x) { return '<a href="' + esc(safe(x.url)) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>'; }).join(' ') + '</div></div>' : '';
  }
  function renderFooter() {
    var u = D.status && D.status.updated;
    $('#updated').textContent = u ? 'Data last refreshed ' + new Date(u).toLocaleString('en-US', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }) + ' (Arizona time).' : 'Data refreshes automatically once the site is deployed.';
  }
  var lastHash = null;
  function route() {
    var h = (location.hash || '#home').slice(1), html;
    var nav = h;
    if (h.indexOf('issue-') === 0) { html = issueView(h.slice(6)); nav = 'newsletter'; }
    else if (VIEWS.indexOf(h) === -1) { h = 'home'; nav = 'home'; html = home(); }
    else { html = { home: home, news: news, events: events, directory: directory, newsletter: newsletter, submit: submit, about: about }[h](); }
    $('#app').innerHTML = html;
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (lastHash !== location.hash) { window.scrollTo(0, 0); lastHash = location.hash; }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act, v = b.dataset.v;
    if (a === 'ev-range') ST.evRange = v;
    else if (a === 'ev-cat') ST.evCat = v;
    else if (a === 'news-src') ST.newsSrc = v;
    else if (a === 'dir-cat') ST.dirCat = v;
    else if (a === 'goto-cat') { ST.dirCat = v; ST.dirQ = ''; location.hash = '#directory'; return; }
    route();
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'dir-q') { ST.dirQ = e.target.value; $('#dir-list').innerHTML = dirList(); }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-sub]'); if (!f) return;
    e.preventDefault();
    var input = f.querySelector('input[type=email]'), msg = f.querySelector('.msg'), btn = f.querySelector('button'), u = D.site.newsletter_url;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) { msg.textContent = 'Enter a valid email address.'; return; }
    if (!u) { msg.textContent = 'Signups open soon. Please check back in a few days.'; return; }
    btn.disabled = true; msg.textContent = 'One moment…';
    fetch(u, { method: 'POST', body: JSON.stringify({ email: input.value.trim(), town: 'cottonwood', website: f.querySelector('.hp').value }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.success) throw 0; input.value = ''; msg.textContent = 'Almost done. Check your inbox (and spam) for a link to confirm.'; })
      .catch(function () { msg.textContent = 'That didn’t go through. Please try again in a minute.'; })
      .then(function () { btn.disabled = false; });
  });
  window.addEventListener('hashchange', route);

  /* ---------- boot ---------- */
  function load(name, fallback, base) {
    return fetch((base || 'data/') + name + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : fallback; }).catch(function () { return fallback; });
  }
  Promise.all([
    load('../site', {}, 'data/'), load('news', []), load('events', []), load('places', []), load('weather', null),
    load('alerts', []), load('issues', []), load('status', {}), load('recurring', [])
  ]).then(function (r) {
    D.site = r[0]; D.news = r[1]; D.events = r[2]; D.places = r[3]; D.weather = r[4]; D.alerts = r[5]; D.issues = r[6]; D.status = r[7]; D.recurring = r[8];
    renderAlerts(); renderFooter(); route();
  });
})();
