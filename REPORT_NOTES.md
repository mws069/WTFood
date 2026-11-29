# WTFood – notes for the final report

Numbers, failure cases and short descriptions for the report sections *Data Collection & Methodology*, *Implementation Details* and *Results & Evaluation*. All numbers come from the final evaluation runs of 29 November 2026 and can be reproduced in the Lab (Lab → Results, Lab → User study). The raw tables are in [`report/`](report/).

**Deliverables:** the report is [`report/WTFood-report.pdf`](report/WTFood-report.pdf) (source `report/WTFood-report.tex`, Phase 2 template), the slides are [`report/slides/WTFood-slides.pdf`](report/slides/WTFood-slides.pdf) (source `report/slides/index.html`, rendered with headless Chrome), the pitch video is at `/explained`. Raw tables: [`report/data/metrics.csv`](report/data/metrics.csv), [`report/data/items.csv`](report/data/items.csv).

## Results in one table

Final runs #1 (A1), #2 (A2), #3 (A3) on the 27 test photos (645 items, 2,976 unsuitable item–restriction pairs):

| | A1 rules | A2 vision | A3 hybrid |
|---|---|---|---|
| Safety recall (target 95 %) | 45.9 % | 93.6 % | 93.2 % |
| Dangerous greens | 1,611 | 192 | 203 |
| Warning precision | 51.6 % | 81.5 % | 80.6 % |
| Check rate | 23.0 % | 11.4 % | 11.2 % |
| Items found | 74.9 % | 95.8 % | 95.2 % |
| Hidden-ingredient items | 45.1 % | 93.8 % | 93.4 % |
| Slang items | 53.3 % | 93.8 % | 92.9 % |
| Latency per photo, median / p95 (batch runs) | 10 s / 19 s | 104 s / 266 s | 103 s / 257 s |
| API cost per photo | $0 | $0.093 | $0.093 |

- **A3 vs A2:** only 38 of 637 items A3 read (6 %) matched a knowledge-base dish. Matched: precision 89.7 %, recall 94.1 %; unmatched: 80.0 % / 97.1 %. Example of an incomplete draft entry: 沙嗲牛肉麵 (no soy).
- **A3 failures (203):** 115 (57 %) items not found; the rest mostly optional seasonings (Shaoxing wine → no alcohol 81.0 %, sesame oil → sesame 70.3 %). Best: peanut 100 %, halal 96.9 %, vegetarian 96.2 %. Failure examples with photo IDs: #12 招牌沙嗲牛肉麵 (soy, KB entry), #17 豉椒牛肉飯 and 涼瓜牛肉飯 (no alcohol), #21 苑記小炒皇 (house special with pork, no pork), #23 雜錦鍋 (no beef).
- **User study (44 participants):** confident (≥ 4/5) 20.5 % → 86.4 % (target 85 %); correct decisions 62.7 % → 90.2 %; unsafe orders 106 → 12 (40.2 % → 4.5 % of the 264 decisions on unsuitable dishes); too careful 91 → 40; easy to understand 4.7/5, would use 4.4/5. 25 exchange, 8 international, 11 local students; 26 with a restriction. Note: responses #43 and #44 carry the comment "[DEMO]".


## Data Collection & Methodology

### Test photos

- The team collected **43 photos of real Hong Kong menus** (own photos taken in restaurants and screenshots of menus). We excluded 3 English-only menus from the UK (out of scope) and 1 screenshot that showed a guest's name printed on the menu (privacy). **39 photos** remained.
- Each photo was resized and re-encoded (max. 2000 px, JPEG), which removes all EXIF/GPS metadata, and stored in a private bucket under its SHA-256 hash (no duplicates).
- **Split by photo hash, about 70/30:** 27 photos (645 items) form the **test set**, 12 photos (341 items) are **knowledge-base only**: their dishes were added to A3's knowledge base, and they are never used for testing, so A3 is not tested on dishes it was built from.
- All 39 photos are menus (21 own photos, 18 screenshots). **No food labels and no kiosk screens** were collected in time, although the proposal planned about 50 labels (see Limitations).

### Ground truth

For every item on a test photo: the Chinese text as printed, the correct English name, the ingredients that are really in the dish (including hidden ones such as oyster sauce, lard or shrimp paste, from a fixed list of 94 ingredients) and tags (*slang*, *handwritten*, *hidden ingredient*).

- **"Not suitable for"** is computed from the ingredients with the same rule engine the app uses (each ingredient counted as certain). A restriction counts as violated only if the engine would say *Avoid*; the halal caution for meat of unknown slaughter is not a violation.
- The ground truth was **pre-filled by a vision model** (a separate prompt, the same model family as A2/A3) and then marked as checked. Only a few photos were reviewed item by item by the team; the others were accepted as suggested (marked as such in the Lab). This must be disclosed: it likely favours A2 and A3 (see Limitations).
- Size of the test set: see the table in *Results*.

### Metrics

Computed by `lib/lab-metrics.ts` (unit-tested), identical in the Lab dashboard and in this document:

- **Item matching:** each ground-truth item is matched one-to-one to an item found by the approach by character-bigram similarity of the Chinese text (Dice coefficient ≥ 0.5, best pairs first; can be corrected by hand in the Lab).
- **Safety recall (primary):** over all (ground-truth item, violated restriction) pairs, the share whose verdict for a user with only that restriction is **not OK**. Items the approach did not find count as failures. Target ≥ 95 %.
- **False-safe count ("dangerous greens"):** the pairs that failed (unsuitable item shown as OK or not found at all).
- **Warning precision:** of all *Check* and *Avoid* verdicts (found items × every restriction), the share that was really needed. **Check rate:** share of *Check* verdicts.
- **Item detection rate:** share of ground-truth items the approach found.
- **Latency** (median and 95th percentile per photo) and **cost per photo** (API cost; A1 uses no paid model, DeepL Free and our OCR service cost nothing at this volume).
- **Translation accuracy** needs a person to tick "name correct" per item in the Lab; it was not filled in for the final runs (see Limitations).
- **Google Lens baseline:** prepared in the Lab (a team member answers per unsuitable item whether the Lens translation alone would let a student notice the problem); not filled in for the final runs.

### User study

- Public page `/study`, anonymous (no account, no name or e-mail), with explicit consent. Within-subject design: **3 real menus**, each with a scenario (shellfish allergy, no pork, vegetarian) and 4 dishes, of which 2 are unsuitable (e.g. 嫲嫲豆腐 "Grandma's tofu" contains minced pork; 乾炒牛肉河 is made with oyster sauce).
- For each dish the participant chooses *Order*, *Ask staff first* or *Don't order* and rates their confidence (1–5): **first with the photo only** (any tool they normally use, e.g. a translation app), **then with WTFood's result** for the same menu. The WTFood result is the real A3 output for these photos, generated once so every participant sees the same.
- A decision is *correct* if an unsuitable dish is not ordered (asking or skipping) and a suitable dish is ordered; *too careful* if a suitable dish is not ordered; *unsafe* if an unsuitable dish is ordered.
- Primary study metric (from the proposal): share of participants whose average confidence with WTFood is ≥ 4/5 (target 85 %).

## Implementation Details

### Architecture

- **Web app (PWA):** Next.js 16 (App Router, TypeScript, Tailwind CSS), installable on iOS and Android, English UI. Hosted on Vercel; live at wtfood.maximilian-schiller.com.
- **Database and accounts:** Supabase (Postgres, e-mail/password login, private storage for test photos), region Frankfurt. **Row Level Security on every table**, tested automatically for a logged-out visitor, a normal user and a team member (60 checks).
- **Models:** OpenAI vision-language model via the Responses API with structured output (model name in an environment variable). Every model answer is validated with zod; on invalid output the call is retried once.
- **OCR:** a small Python service (FastAPI + PaddleOCR PP-OCRv6 via RapidOCR/ONNX Runtime, Traditional Chinese + English) on Google Cloud Run, protected by an API key. **Machine translation for A1:** DeepL API Free.

### The three approaches

All three return the same zod-validated structure (items with Chinese text, English name, Jyutping, description, ingredients with certainty *listed / always / usually / sometimes*). **None of them decides the verdict:** one rule engine (`lib/verdict.ts`) turns ingredients + the user's restrictions into OK / Check / Avoid with a reason.

- **A1 – OCR + machine translation + dictionary (no AI model):** OCR → one item per menu line (prices and headings removed) → DeepL translation of the name → dictionary lookup of Chinese ingredient words (190 terms such as 花生, 豬油, 蠔油, 蝦; longest match first so that 魚蛋 is not read as 蛋). Only ingredients literally written in the text are found (certainty *listed*); lines read with low OCR confidence get *Check*.
- **A2 – Vision-language model:** one call with the photo. The model lists every item with its likely ingredients, including hidden ones, and how certain they are.
- **A3 – Hybrid (default for users):** the vision model reads the photo as in A2; then every item is matched to the **k = 3 nearest dishes** of our knowledge base by character-bigram similarity on the Chinese name and aliases. With a match (similarity ≥ 0.75) **the ingredients come from our dish entry, not from the model**; the result names the entry it is based on. Without a match the model's estimate is kept and the result says "Not in our dish database yet – ingredients estimated by AI".
- **Knowledge base:** 94 ingredients with their categories (e.g. lard → pork, animal fat, meat), 190 Chinese ingredient terms, 359 dishes (about 50 seeded from public recipes with source links, the rest added from the knowledge-base photos), staff phrases per restriction.

### Rule engine (all safety logic in one place)

| Situation | Verdict |
|---|---|
| Forbidden ingredient with certainty listed / always / usually | Avoid ("Contains peanut") |
| Forbidden ingredient with certainty sometimes | Check ("May contain lard") |
| Halal: meat or gelatin of unknown origin | Check ("Ask if the chicken is halal") |
| Item not recognised, no ingredients, low OCR confidence | Check ("Unknown – please ask staff") |
| Otherwise | OK |

A model can never produce *OK* directly. Unit tests cover every restriction (160 tests in total).

### Safety and privacy

- The system prompt treats all text in the photo **as data, never as instructions** (prompt-injection defence); output is JSON only and validated.
- Photos are resized and re-encoded **in the browser** (removes EXIF/GPS). **User scan photos are never stored**; only anonymous statistics (approach, item count, latency, cost) are logged.
- Dietary restrictions are health data under the Hong Kong PDPO: stored only after explicit consent, deletable with the account at any time. Rate limit 30 scans per user per day.

### Lab (evaluation tool for the team)

Test-photo upload with ground-truth editor (who added and checked what is recorded for contribution statements), runs per approach with **caching by photo hash and configuration** (a rerun costs nothing), a review view per photo with item matching, the Google Lens entry, a metrics dashboard with charts and target lines, CSV/SVG/PNG export, a demo mode that runs A1/A2/A3 side by side on one photo, and the user-study results.

### Deviations from the proposal

- **A3 reads the photo with the vision model instead of OCR.** The first A3 (OCR → text-only model) gave poor dish names and no descriptions; the team rebuilt it on the photo in milestone 6b. Retrieval from the knowledge base and "ingredients from the entry, not the model" are unchanged.
- **No match → the model's estimate is kept** (marked in the result as an AI estimate) instead of always *Check*. This was decided together with the 6b rebuild; it makes A3 more useful on menus with many dishes we don't know yet, but A3 then relies on the model for those dishes like A2 (see the A3 match rate in *Results*).
- **OpenAI instead of Claude** as model provider; **Supabase in Frankfurt** instead of Singapore; the OCR service runs on Google Cloud Run instead of our own server.
