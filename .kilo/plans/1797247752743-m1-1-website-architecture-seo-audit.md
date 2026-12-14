# M1.1 — Website Repository, Architecture & Technical SEO Audit

Repository: `/Users/mehmeet43/Documents/GitHub/mehmeet.com` · Production: https://mehmeet.com/ · Stated checkpoint `5a453a7` (not re-verified — Git commands prohibited by milestone rules; treated as owner-supplied).
Legend: **[C]** confirmed from repository evidence · **[A]** assumption · **[R]** recommendation · **[V]** requires owner/live verification.

---

# PART A — M1.4.1 Technical SEO Foundation: implementation-ready plan

**Status: IMPLEMENTATION-READY. Not yet implemented. Hand to an implementation-capable agent; do not implement in plan mode.** On completion the implementer marks the milestone “implemented, pending owner verification and deployment” — production behaviour is **not** verified until the owner runs §A6 after deployment. No commit/stage/push/deploy, no Git commands, no builds, no live HTTP tests by the implementer.

## A0. Owner-confirmed live findings (supersede audit §5–§6 assumptions)

Confirmed by owner 2026-12-14: canonical host `https://mehmeet.com`; www→apex 301 preserves path+query; `/sitemap.xml` returns HTTP 200 with HTML; nonexistent URLs return HTTP 200 (soft-404); Cloudflare Bot Preference Sync enabled; live `/robots.txt` = Cloudflare-managed directives prepended to invalid HTML (i.e. the current fallback body); Pages deploys `main` automatically with **no explicit build command** (static upload of repo root).
**Contradiction check:** audit §6 hypothesised a dashboard `/*`→homepage rule. Owner findings do not prove one — missing static files + Pages fallback explain all three symptoms (sitemap-as-HTML, robots-as-HTML, 200-on-missing). Creating the real files is also the diagnostic: if behaviour persists after deploy, a dashboard rule exists and becomes an owner-remediation item (§A5). www 301 and 5xx history are already healthy/owner-side; out of scope here.

## A1. Create `404.html` (repo root)

Cloudflare Pages serves a root `404.html` with a true HTTP 404 for unmatched paths (no build step needed). Spec — mirror `support/index.html` head/body patterns exactly:
- `<!DOCTYPE html>`, `<html lang="en">`, charset + viewport metas (copy `support/index.html:4-5`).
- Title: `Page not found — Mehmet Ş. Taşkesen`. Meta robots: `noindex, nofollow`. **No canonical** (never canonicalise an error page), no meta-refresh/redirect, no meta description needed.
- Stylesheet: **absolute** `<link rel="stylesheet" href="/style.css">`. Critical: Pages serves this file’s body at the *requested* (nonexistent) URL, so relative `../style.css` would break at unknown depths.
- Body: `<main class="container legal-page">` → `<header class="legal-header">` with `<a href="/" class="back-link">← Home</a>`, `<h1>Page not found</h1>`, `<p class="legal-intro">` one honest sentence (e.g. “The page you’re looking for doesn’t exist.”); optionally one `<section class="legal-content">` line linking `/privacy/` and `/support/`. Nothing else — no cards, no JavaScript.

## A2. Create `sitemap.xml` (repo root)

Valid XML, `<?xml version="1.0" encoding="UTF-8"?>` + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`, one `<url><loc>` per entry, **no `<lastmod>`, `<priority>`, or `<changefreq>`** (nothing invented). Exactly these 5 URLs (absolute, HTTPS, non-WWW, trailing-slash as per site convention):

| Include | Why |
|---|---|
| `https://mehmeet.com/` | Homepage, indexable, canonical target of §A4 |
| `https://mehmeet.com/support/` | Public support page, indexable, linked from footer (`index.html:586`) |
| `https://mehmeet.com/privacy/` | Privacy hub, indexable, self-canonical (`privacy/index.html:15`), footer-linked |
| `https://mehmeet.com/privacy/luckynumbers/` | Individual policy, indexable, self-canonical, linked from hub (`privacy/index.html:75`) — store-listing URL, must be discoverable |
| `https://mehmeet.com/privacy/chala/` | Individual policy, indexable, self-canonical, linked from hub (`privacy/index.html:80`) |

Exclude: `/love/` (explicit `noindex, nofollow`, `love/index.html:14` — private-purpose page); `404.html` (error page); all planned `/apps/*` product pages (do not exist yet — audit §8; add only when each page ships); any www/http/redirected variant. **Maintenance rule to state in the report:** every future indexable page adds its self-canonical URL here in the same change; nothing else changes.

## A3. Create `robots.txt` (repo root)

Minimal, discoverability-preserving content:
```
User-agent: *
Allow: /

Sitemap: https://mehmeet.com/sitemap.xml
```
Rationale/constraints: no `Disallow` (nothing should be blocked; `/love/` exclusion is already handled by its robots meta), no crawler-specific groups (avoids duplication/conflict), **no AI-training/AI-assistant rules added at this stage by design**. Cloudflare Bot Preference Sync will prepend its managed block before this file’s content at the edge — legal per RFC 9309 (groups for the same agent merge; the more specific/most-restrictive rules govern). **Owner-review risk to document:** read the live prepended block after deploy; if it disallows any crawler the owner wants, that is a dashboard setting, not fixed by editing this file. If the live file still shows HTML after the prepended block, the static file is not being served (§A5 branch).

## A4. Canonical edits (only two files)

Pattern to match: existing canonicals at `privacy/index.html:15`, `privacy/chala/index.html:15-18`, `privacy/luckynumbers/index.html:15-18` (all verified correct — **do not touch** privacy pages at all, body or head).
1. `index.html` — insert `<link rel="canonical" href="https://mehmeet.com/">` in `<head>` after the meta description (`index.html:9-12`), before the stylesheet link (`:14`). Nothing else in the file changes (design, cards, copy untouched).
2. `support/index.html` — insert `<link rel="canonical" href="https://mehmeet.com/support/">` after its meta description (`support/index.html:9-12`), before stylesheet (`:14`). Body content untouched per scope.
Untouched: `/love/` (no canonical, keep `noindex`); no page gets OG/Twitter/JSON-LD in this milestone (separate later milestone — audit P1#5, needs owner-supplied share image).

## A5. Expected production behaviour & failure branch

After owner commits/pushes to `main` (Pages auto-deploy, no build command): `/sitemap.xml` → 200 `application/xml` (real XML, 5 URLs); `/robots.txt` → 200 `text/plain` (Cloudflare block + the 4-line file); any nonexistent path → **HTTP 404** with the new branded body at full styling; www→apex 301 unchanged (§A0). **If any of these still returns homepage HTML/200 after deploy:** a dashboard Redirect/Transform rule is overriding static files — stop, do not add `_redirects` workarounds; owner inspects Pages/Redirect rules (§12 of audit) as the follow-up. This branch is the resolution of the audit’s wildcard hypothesis.

## A6. Validation (implementer, local only) + owner verification commands

Implementer checks before reporting: XML well-formedness (e.g. `python3 -c` stdlib `ElementTree` parse — no dependencies added); grep confirms exactly one canonical per public page and zero in `404.html`/`love/`; `404.html` contains no `href="..`/relative asset references; sitemap `<loc>` set equals §A2 table exactly.
Owner, after deployment (hand over verbatim):
```
curl -sI https://mehmeet.com/sitemap.xml
curl -s https://mehmeet.com/sitemap.xml
curl -sI https://mehmeet.com/robots.txt
curl -s https://mehmeet.com/robots.txt
curl -sI https://mehmeet.com/this-page-does-not-exist
curl -sI https://www.mehmeet.com/privacy/chala/
```
Expected: XML content-type + 5 `<loc>`s; robots text beginning with Cloudflare block then `Sitemap:` line (flag any conflict to owner review); title/path 404 status for the missing URL; 301 to apex for www. Then resubmit `sitemap.xml` in Search Console.

## A7. Scope fences & deliverable

**Never touch:** `love/` (page/assets/indexing), privacy/support body copy, homepage design/cards, `style.css`, DNS/Cloudflare/email/Radio NY infra, headers/cache policy. No frameworks/dependencies/build pipeline/`_redirects`/`_headers`. No new product pages.
**Implementer’s report must contain:** (1) files created/modified; (2) exact changes + rationale per §A1–A4; (3) sitemap inventory + exclusion rationale (§A2); (4) expected production behaviour (§A5) vs verified behaviour (none claimed pre-deploy); (5) remaining risks (Bot Preference Sync block review; dashboard-override branch; GSC resubmission); (6) §A6 commands; (7) recommended next milestone: **M1.4.2 = owner live verification + Search Console sitemap resubmission**, then audit M1.3 pilot `/apps/pick-your-lucky-numbers/` (name decided, §1).

---

## 1. Executive summary

- **[C]** The deployable site is 6 static HTML pages + 2 CSS files + 10 WebP icons + one self-contained personal page (`/love/`). No JavaScript files, no framework, no build config, no package manifest in the repo. This is an ideal base for framework-free product pages.
- **[C]** Titles, meta descriptions, `lang`, and viewport are present and unique on every public page; heading hierarchy is clean (single H1, ordered H2/H3). The gap is distribution metadata and crawl infrastructure, not content basics.
- **[C]** No `sitemap.xml`, `robots.txt`, `404.html`, `_redirects`, `_headers`, `wrangler.toml`, `package.json`, favicon, Open Graph/Twitter tags, or JSON-LD exist anywhere in the repo (glob-verified). This directly explains the historical `/sitemap.xml`-serves-homepage behaviour **[A: via dashboard/Pages fallback, V live]** and means the known soft-404 / `/*` duplicate / 5xx issues **cannot be fixed from the repo alone until dashboard rules are inspected**.
- **[C]** Canonical tags exist only on the three privacy pages (`privacy/index.html:15`, `privacy/chala/index.html:15-18`, `privacy/luckynumbers/index.html:15-18`). Homepage and Support have none.
- **[C→Decided 2026-12-14]** Naming conflict resolved by owner: canonical product name is **“Pick Your Lucky Numbers”**, slug `/apps/pick-your-lucky-numbers/` (matches App Store listing + homepage `index.html:395`). The privacy page title/slug (“Lucky Numbers”, `/privacy/luckynumbers/`) is preserved unchanged; aligning its visible title is an optional follow-up, not part of the pilot. Google Play id `com.mehmeet.luckypicks` (`index.html:415`) remains only an outbound store link.
- **[C]** Chala has a full privacy policy (`privacy/chala/index.html`) but no homepage card, no store links, and no inbound link except the privacy hub (`privacy/index.html:79-83`). It is effectively orphaned today.
- **[R]** Recommended sequence: (1) foundation fixes — canonicals, `robots.txt`, manual `sitemap.xml`, `404.html`, favicon, OG basics; (2) Lucky Picks pilot product page + homepage `Details →` links; (3) Chala (incl. adding its homepage card); (4) Focora; (5) docs + optional sitemap script. Skip `/apps/` initially (§8).

## 2. Repository inventory

| Path | Purpose |
|---|---|
| `index.html` (594 lines) | Homepage: intro, 10 app cards, Experience, Elsewhere, footer |
| `style.css` (557 lines, ~8 KB) | Single shared stylesheet for homepage + legal/support pages; design tokens `:root` (`style.css:1-14`), mobile (`style.css:401-467`), dark mode (`style.css:474-494`), legal-page patterns (`style.css:500-557`) |
| `privacy/index.html` | Privacy hub; links the two individual policies (`privacy/index.html:73-84`) |
| `privacy/luckynumbers/index.html` (183 lines) | Lucky Numbers policy, updated Nov 30 2026 (`:174-176`) |
| `privacy/chala/index.html` (353 lines) | Chala policy, updated Dec 14 2026 (`:344-346`); documents Chala Plus (`:50-51`) |
| `support/index.html` (67 lines) | Generic support page; app list is plain text, no links (`support/index.html:54-60`) |
| `love/index.html` (915 lines) + `love/style.css` (1086 lines) + `love/photos/` | Personal, `noindex, nofollow` (`love/index.html:14`); 32 JPGs ≈ 11 MB total + 3 `.txt` story files; all JS is inline (`love/index.html:97-911`). Isolated design system, not a model for product pages |
| `icons/*.webp` (10 files, ~3–18 KB each, ~80 KB total) | App icons referenced by homepage cards |

Confirmed absences (glob `**/{_redirects,_headers,robots.txt,sitemap.xml,404.html,*.md,wrangler.toml,package.json,favicon*}` → no matches; root `ls` confirms): no sitemap, robots.txt, 404 page, redirect/header/Cloudflare/build config, favicon, fonts (system stack only, `style.css:36-43`), JS files, screenshots, OG images, or project documentation (`AGENTS.md`, strategy/SEO docs). `.DS_Store` files sit in root, `icons/`, `love/`, `love/photos/` — if the Pages output directory is the repo root **[V]**, they are publicly served today.

## 3. Current architecture assessment

- **Homepage** (`index.html:19-591`): `main.container` → `header.intro` (H1 `:24`, social `nav` `:35-62` with `aria-label`) → Apps `section` (`:68-427`) → Experience (`:431-512`) → Elsewhere (`:516-575`) → `footer` (`:578-589`, legal `nav` to `/privacy/` + `/support/` `:585-586`).
- **App card pattern** (reusable): `article.item` = `img.app-icon` (with `width`/`height=100` and descriptive `alt`, e.g. `:77`) + `div.app-content` > `div.item-heading` (`h3` + `.year`/`.status`) + one-line `<p>` + `div.meta` (platform text + `.store-links`). Styled at `style.css:173-320`. All external links use `target="_blank" rel="noopener noreferrer"` consistently. Anomalies: CueFlow card is compactly formatted unlike all others (`index.html:76-89`) — recent-edit drift, harmless but should be normalised when cards gain `Details →` links; Radio NY has no store link (Coming Soon, `:254`); only Lucky Numbers has dual-store links (`:406-420`).
- **Navigation**: no site-wide header/nav; legal/support pages use a `← Home`/`← Privacy` back-link (`support/index.html:22`, `privacy/chala/index.html:28`). Footer is the only global nav. Adequate at current size; product pages should reuse the back-link + footer pattern.
- **Shared styling**: one stylesheet, CSS custom-property tokens, class-based components (`.container`, `.section-heading`, `.item`, `.meta`, `.legal-*`). No duplication between homepage and legal pages. Stylesheet href is inconsistent: relative `style.css`/`../style.css` (`index.html:14`, `support/index.html:14`, `privacy/index.html:17`) vs absolute `/style.css` (`privacy/chala/index.html:20`, `privacy/luckynumbers/index.html:20`). **[R]** Standardise on absolute `/style.css` — robust at `/apps/<slug>/` depth.
- **Responsive/dark**: fluid `min()` container (`style.css:50`), 600 px breakpoint, `prefers-color-scheme: dark` token swap. No framework needed to support product pages.
- **Reusable for product pages without changes**: `.container`, `.legal-page/.legal-header/.legal-content` (text-column pages), `.app-icon`, `.meta/.store-links`, `.section-heading`, footer, tokens. New work is additive: screenshot gallery, feature list, FAQ, comparison table classes.

## 4. Page-level SEO inventory

| URL | File | Title | Meta desc. | Canonical | Lang / Viewport | Robots | H1 | OG/Twitter/JSON-LD |
|---|---|---|---|---|---|---|---|---|
| `/` | `index.html:7,9-12,2,5` | Mehmet Ş. Taşkesen — iOS Developer | ✅ unique | ❌ none | en / ✅ | none (indexable) | ✅ `:24` | ❌ all absent |
| `/privacy/` | `privacy/index.html:8,10-13,15` | Privacy — Mehmet Ş. Taşkesen | ✅ | ✅ self (`:15`) | en / ✅ | none | ✅ `:27` | ❌ |
| `/privacy/luckynumbers/` | `:8,10-13,15-18` | Lucky Numbers — Privacy Policy \| Mehmeet | ✅ | ✅ self | en / ✅ | none | ✅ `:30` | ❌ |
| `/privacy/chala/` | `:8,10-13,15-18` | Chala Water Tracker — Privacy Policy \| Mehmeet | ✅ | ✅ self | en / ✅ | none | ✅ `:30` | ❌ |
| `/support/` | `support/index.html:7,9-12` | Support — Mehmet Ş. Taşkesen | ✅ | ❌ none | en / ✅ | none | ✅ `:24` | ❌ |
| `/love/` | `love/index.html:12,14` | ❤️ | ❌ none (intentional) | ❌ | tr / ✅ (`:9`) | `noindex, nofollow` ✅ | ❌ none | ❌ (intentional) |

Findings:
- **[C]** No duplicate titles/descriptions; no `meta keywords` (correctly omitted — not a ranking factor).
- **[C]** Heading order is valid everywhere it exists: H1→H2→H3 on homepage (`:24,:71,:80…`), H1→H2 on legal pages. `/love/` has no headings (personal page, low priority).
- **[C]** All three privacy pages begin with a blank line before `<!DOCTYPE html>` (`privacy/index.html:1`, `privacy/chala/index.html:1`, `privacy/luckynumbers/index.html:1`) — cosmetic/validity nit, browsers tolerate it.
- **[C]** Geo-locale inconsistency worth an owner decision: page text mixes “Mehmet” (person) and “Mehmeet LLC” (publisher, e.g. `privacy/chala/index.html:12,43`). Keep as-is unless branding changes; just be consistent on product pages.
- **[C]** Support page app list (`support/index.html:57-59`) omits CueFlow (homepage's first card) and Chala, and lists Coming-Soon Radio NY as supported. Privacy hub lists only 2 of 10 apps (`privacy/index.html:73-84`) — acceptable **only if** other apps truly rely on the general policy **[V]**.
- **[C]** Homepage links to individual privacy policies only indirectly via `/privacy/`; there is no direct link to either policy or to any Chala surface.

## 5. Sitemap and robots.txt status

- **[C]** Neither file exists. Generation is therefore neither manual nor automated — it is absent. Nothing in the repo references a sitemap.
- This is consistent with the historical report that `/sitemap.xml` returned homepage HTML **[A: Pages/dashboard fallback serving index for unknown paths — same mechanism suspected for the `/*` duplicate and for `/love/` missing-`.txt` fetches guarded against at `love/index.html:486-504`]**. Which dashboard rule causes it **[V]**.
- **[R] Simplest reliable approach (do not implement in M1.1):**
  1. **Immediate (M1.2):** hand-written, checked-in `sitemap.xml` at repo root listing exactly the indexable canonical URLs: `/`, `/privacy/`, `/privacy/luckynumbers/`, `/privacy/chala/`, `/support/` (exclude `/love/`). Omit `<lastmod>` rather than fabricating dates. Add `robots.txt` allowing all and referencing `Sitemap: https://mehmeet.com/sitemap.xml`.
  2. **Later (optional, M1.6):** a dependency-free Python-stdlib script (e.g. `scripts/generate-sitemap.py`) that walks `**/index.html`, skips `noindex` pages, and emits the same file; run manually before deploy or via the Cloudflare Pages build command if the owner confirms build settings **[V]**. With ≤10 URLs, manual + a pre-publish checklist in `SEO_STANDARDS.md` is honestly sufficient; automation only pays off once product pages multiply.
  3. Never list redirected/www/non-canonical URLs; every sitemap URL must return 200 with a self-referencing canonical.

## 6. Website health & HTTP behaviour

Repo-confirmed: no `404.html` (Pages default 404 applies **[A]**), no `_redirects`/`_headers`, no cache or security-header config in repo, trailing-slash convention is consistently directory-style (`/privacy/`, `/privacy/chala/`) in internal links. Hostname canonicalisation (www→apex), the suspected `/*`→homepage rule, cache headers, and the GSC 5xx/522 history are **dashboard/live properties [V]** — the repo can neither confirm nor fix them. Two repo-side actions do address the symptoms regardless of dashboard state: a real `sitemap.xml` (removes the fake-XML response) and a branded `404.html` (Pages serves it with a true 404 status, killing soft-404 risk for mistyped URLs — but **not** if a dashboard wildcard redirect to `/` overrides it **[V]**).

Owner verification checklist for this section is consolidated in §12.

## 7. Performance & accessibility findings (static review only — no CWV/PageSpeed claims)

Perf strengths **[C]**: zero JS on the public site, zero webfonts (system stack), one 8 KB CSS file, WebP icons totalling ~80 KB with explicit `width`/`height` (CLS-safe, `index.html:77` pattern; CSS renders 52 px/44 px at `style.css:201-220`), no render-blocking extras beyond the single stylesheet.
Risks/opportunities:
- **[C]** No `loading="lazy"` anywhere — all 10 icons load eagerly. Impact is tiny today (~80 KB) but the convention must be set before screenshots arrive: above-the-fold product hero eager, below-fold gallery lazy + `decoding="async"`, always with `width`/`height`.
- **[C]** `/love/photos/*.jpg` are 130–600 KB each (≈11 MB corpus, loaded one-at-a-time by JS — acceptable for that page, but they are publicly downloadable despite `noindex`; owner to confirm intent **[V]**).
- **[C]** `love/index.html:38` has `<img src="">` before JS assigns a photo — empty-src request/noise; personal page, P3.
- **[C]** No `:focus-visible` styles anywhere (grep-verified); keyboard focus relies on inconsistent browser defaults, and `.item:hover` lift (`style.css:192-196`) has no focus equivalent. Add a shared `:focus-visible` rule with the existing `--link` token.
- **[C/A]** `--tertiary #86868b` (`style.css:6`) is used for 12–13 px text (`.year` `:256-264`, `.meta` `:298-309`, footer `:373-388`) — estimated ≈3.5:1 on white, below WCAG AA 4.5:1 for small text. `--secondary #6e6e73` is estimated ≈4.9:1 (passes). Treat as “likely fail, verify with a contrast tool” **[V]**; dark-mode tertiary on `#111` is likely fine.
- **[C]** Semantics are good: `main/header/section/article/footer/nav` with `aria-label`s (`index.html:35,584`); buttons only on `/love/`. No `prefers-reduced-motion` handling — currently irrelevant (no animation beyond 120–160 ms transitions), revisit if video/carousels are added.

## 8. Recommended product page architecture

**URL structure [R]:** adopt the proposed tree minus `/apps/` for now:
```
/  /apps/pick-your-lucky-numbers/  /apps/chala-water-tracker/  /apps/focora/
```
(Slug **decided 2026-12-14**: “Pick Your Lucky Numbers” matching the App Store listing + homepage `index.html:395`; `/privacy/luckynumbers/` preserved unchanged. Chala/Focora slugs follow the same match-the-store-listing-name rule.)
- Preserve `/`, `/privacy/`, `/privacy/luckynumbers/`, `/privacy/chala/`, `/support/` exactly; never rename privacy URLs (store listings point at them **[A]**).
- **`/apps/` index: defer [R].** Today it would duplicate the homepage catalog verbatim (thin, competing content) and add a maintenance surface for zero extra intents. Revisit only if a distinct “all apps” landing intent is targeted or the catalog outgrows the homepage. Homepage remains the catalog; product pages are reached from cards.
- **Homepage card changes [R]** (per owner direction §7 of brief): wrap icon+name in one link to the product page, add small `Details →` text link in `.meta` next to store links, keep App Store/Google Play as direct external links, no buttons/expansion. Normalise CueFlow card formatting in the same edit.
- **Page template [R]** (framework-free, extends existing CSS): reuse `.container` + `.legal-page` text column; header block (`.app-icon` large variant + H1 product name + one-line hook + `.meta` platforms + store links); sections — Overview, Features (Benefits), Screenshots (lazy WebP + alt + dimensions), Free vs Plus comparison table where applicable, FAQ (`h2`/`h3` or `<details>`), Related apps (reuse `.item` rows), footer with Privacy/Support links. Each page: unique title/description, self-referencing canonical, OG/Twitter tags, `SoftwareApplication` JSON-LD containing **only verifiable fields** (name, operatingSystem, applicationCategory, `offers` price only if verified from the store, sameAs store URLs; **no** aggregateRating/reviews), `FAQPage` schema only if the FAQ is visibly on-page, optional `BreadcrumbList`. YouTube: lite/no-cookie embed or plain linked thumbnail — decide at template time; no autoplay.
- **Assets [R]:** `apps/<slug>/screenshots/*.webp` colocated with the page; icon reused from `/icons/`. No fabricated ratings, prices, download counts, or features — copy sourced from the actual store listings and privacy policies already in-repo (e.g. Chala local-storage/Plus facts at `privacy/chala/index.html:79-94,106-140`).

## 9. Recommended documentation structure

**[R]** Create later (M1.6, not in this audit), all at repo root unless noted. Caveat: if Pages publishes the repo root **[V]**, these files become public URLs — keep them free of secrets, or confirm the output directory first.
- `AGENTS.md` — working rules: static-only stack, no framework/build, preserve all existing URLs, Pages deploy = push to `main`, pre-publish checklist pointer. (Only file an agent must read first.)
- `SEO_STANDARDS.md` — per-page checklist: title/description rules, canonical format (trailing slash, apex host), OG set, heading rules, image rules (alt/dimensions/lazy), sitemap-update rule, JSON-LD allowed fields.
- `PRODUCT_PAGE_TEMPLATE.md` — copy-paste HTML skeleton with placeholders mapping to §8; the single source for building Lucky Picks/Chala/Focora consistently.
- `WEBSITE_STRATEGY.md` — audience, URL architecture, product-page priority order, homepage-card linking rules, what counts as done.
- `MILESTONE_TRACKING.md` — milestone log (this audit = M1.1) with status/decisions; keep strategy docs stable, log outcomes here.
- `KEYWORD_RESEARCH.md` — **defer** until a keyword milestone exists; fold interim notes into `WEBSITE_STRATEGY.md` to avoid an empty doc and duplication.

## 10. Prioritised findings

**P0 — crawl/indexation blockers**
1. No `sitemap.xml` / `robots.txt` in repo (§5). Historical fake-XML response consistent with absence.
2. Dashboard-dependent: suspected wildcard rule making `/*` a homepage duplicate + soft-404s, and unknown GSC 5xx validation result. Repo cannot fix; owner must inspect (§12). **Update (owner-confirmed live, 2026-12-14):** www→apex 301 works; soft-404 confirmed (missing URLs = HTTP 200); no dashboard wildcard proven — see Part A §A0/A5 for the diagnostic branch.
3. No custom `404.html` — mistyped/dead URLs (incl. the two obsolete WordPress wildcards) depend on Pages default handling **[V live status codes]**.

**P1 — should fix with foundation milestone**
4. Missing canonicals on `/` and `/support/` (§4).
5. No OG/Twitter metadata or share image on any page; no favicon set anywhere (grep/glob-verified).
6. Lucky naming conflict (three names, §1/§13) blocks `/apps/lucky-picks/` slug and copy. **Resolved 2026-12-14:** canonical name “Pick Your Lucky Numbers”, slug `/apps/pick-your-lucky-numbers/`.
7. Chala orphaned: privacy page exists, zero homepage presence/links (§4); Support list omits CueFlow + Chala (`support/index.html:57-59`).
8. No `:focus-visible` styling; tertiary small-text contrast likely < AA (§7).

**P2 — quality/robustness**
9. No security/cache headers in repo (`_headers` absent; dashboard state unknown **[V]**). Low-risk set first (nosniff, Referrer-Policy, Permissions-Policy); CSP needs care because `/love/` uses inline script (`love/index.html:97`).
10. Stylesheet href inconsistency relative vs absolute (§3); no lazy-loading convention (§7).
11. `.DS_Store` files in publishable tree; blank first lines on privacy pages (`privacy/index.html:1` etc.).

**P3 — polish**
12. `theme-color`, `og:locale`, lastmod automation; `/love/` empty `src=""` (`love/index.html:38`) and public photo corpus intent; CueFlow card formatting normalisation (`index.html:76-89`).

## 11. Proposed implementation milestones (for a future implementation agent)

- **M1.4.1 Foundation (implementation-ready, Part A above):** canonicals (`/`, `/support/`), `robots.txt`, manual `sitemap.xml`, branded `404.html`. (Favicon set, OG/Twitter, Support-list fix, `:focus-visible` + contrast remain audit P1/P2 items for a later milestone.)
- **M1.3 Lucky pilot:** name/slug decided (“Pick Your Lucky Numbers”, `/apps/pick-your-lucky-numbers/`) → build product page from template (§8) with real store links/screenshots → wire homepage card (`Details →` + icon/name link) → update sitemap → GSC URL inspection.
- **M1.4 Chala:** add homepage card (needs icon file — none exists in `icons/` today **[C]**, owner supplies) + `/apps/chala-water-tracker/` using facts already in `privacy/chala/index.html`; update Support list.
- **M1.5 Focora:** `/apps/focora/` + card wiring.
- **M1.6 Docs & hardening:** create §9 docs; decide sitemap script vs manual (§5); evaluate `_headers` (security/cache) after confirming dashboard rules to avoid duplication/conflict.
- **M1.7 Measurement (owner-led):** PageSpeed/CWV on homepage + pilot page, GSC coverage re-check, 5xx validation outcome.

## 12. Owner verification checklist (Cloudflare / Search Console / live)

Cloudflare dashboard: (a) Pages project — production branch, build command/output directory (is it `/`? is there any build step?), custom-domain/apex-www redirect rule and its target; (b) any Redirect Rules / Transform Rules matching `/*`, `/sitemap.xml`, or WordPress-era wildcards — disable wildcard-to-home if present; (c) `_headers`-equivalent rules, cache rules for `style.css`/icons; (d) confirm whether `.DS_Store`/`*.md` paths are publicly reachable.
Live HTTP (curl/screenshot): status + content-type for `/sitemap.xml`, `/robots.txt`, `/nonexistent-test-url`, `www` and `http` variants, `/love/` assets; confirm 404 page returns real 404.
Search Console: outcome of the 5xx validation; Coverage/Pages report for duplicates (`/*`), soft-404s, and the two WordPress 404s; confirm homepage + 3 privacy pages + `/support/` indexed, `/love/` excluded.

## 13. Decisions requiring owner approval

1. ~~**Canonical Lucky product name & slug**~~ **DECIDED 2026-12-14:** “Pick Your Lucky Numbers” / `/apps/pick-your-lucky-numbers/`; privacy URL `/privacy/luckynumbers/` stays regardless.
2. **`/apps/` index:** approve deferral (§8) or require it at launch.
3. **`/love/` intent:** confirm public-by-URL personal page is intended (photos publicly downloadable), or move it out of the deployable tree.
4. **Migrating dashboard rules into repo** (`_redirects`/`_headers`) vs keeping dashboard as source of truth — pick one per concern to avoid conflicts (§6, §10.9).
5. **Share image & favicon assets:** supply/approve a 1200×630 OG image and favicon set (none exist today).
6. **Chala homepage presence:** approve adding the card + supplying `icons/chala.webp` and store URLs/screenshots (none in repo).
7. **Doc placement:** confirm Pages output directory before adding root-level strategy docs (§9 caveat).

## 14. Confirmation

Read-only gate honoured: no source files were modified, created (other than this plan/report file), renamed, or deleted; no builds, deploys, dependency installs, Git mutations, or dashboard changes were performed. Findings above are labelled confirmed / assumption / recommendation / owner-verification throughout. No implementation is proposed beyond the milestone plan in §11, pending the decisions in §13.
