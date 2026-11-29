# WTFood

"What's The Food?" A mobile-first web app for international students in Hong Kong: photograph a Chinese menu, kiosk screen or food label and see for every item whether it fits your dietary restrictions (OK / Check / Avoid).

Live: https://wtfood.maximilian-schiller.com

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values (Supabase dashboard → Project Settings → API Keys).
3. `npm run dev`, then open http://localhost:3000

## Project structure

| Path | What it is |
|---|---|
| `app/welcome`, `app/signup`, `app/login`, `app/forgot-password`, `app/reset-password` | Logged-out screens |
| `app/consent`, `app/restrictions` | Onboarding: consent for health data, then the restrictions picker (also used to edit them) |
| `app/(tabs)` | Screens with the bottom tab bar: Home, Scan, Lexicon, Ask staff, FAQ, Profile |
| `app/privacy` | Public privacy notice |
| `app/auth/confirm`, `app/auth/signout` | Email links and log out |
| `app/(tabs)/lexicon` | Dish lexicon: search, dish detail with the verdict for your profile |
| `app/lab` | Lab (team only): knowledge base editor for dishes, ingredient terms and staff phrases |
| `lib/strings.ts` | **All UI text** in one place |
| `lib/restrictions.ts` | The dietary restrictions users can choose, and which ingredient categories each one rules out |
| `lib/ingredients.ts` | All ingredients with their categories (e.g. soy sauce = soy + gluten) |
| `lib/verdict.ts` | **Rule engine**: the only place that decides OK / Check / Avoid (tests in `lib/verdict.test.ts`) |
| `lib/approaches/` | The three approaches A1, A2, A3 plus the OCR and DeepL clients |
| `lib/a3-match.ts` | A3 retrieval: nearest dishes by character-bigram similarity |
| `app/(tabs)/scan` | Scan flow, results, Ask-staff card per dish, Report-mistake sheet |
| `app/(tabs)/ask` | Ask staff: translator (typed or spoken, both directions) and ready-made questions |
| `lib/translator.ts` | OpenAI calls of the translator (Cantonese, English, dish questions, speech-to-text) |
| `lib/tips.ts` | Tips and fun facts on Home (one at random per visit) |
| `lib/item-stream.ts` | Reads the model's JSON while it is written, so dishes appear one by one |
| `lib/order.ts` | Order helper: picked dishes as lines in Chinese for the staff |
| `lib/currency.ts` | Price conversion from HK$ into the user's currency (daily ECB rate) |
| `public/sw.js` | Service worker: installable app, Ask staff without a connection |
| `scripts/seed/` | Seed data: Chinese ingredient terms, about 50 dishes (drafts), Ask-staff phrases |
| `lib/validation.ts` | Form checks (zod) |
| `lib/supabase/` | Supabase clients (browser, server, admin) and the session refresh used by `proxy.ts` |
| `supabase/migrations/` | Database tables and access rules (Row Level Security) |
| `supabase/templates/` | Email templates to paste into the Supabase dashboard |

Logged-out visitors are sent to `/welcome` by `proxy.ts`. Users log in with username or email + password. Before they see the tabs, they must have a username (older accounts pick one on their next login), give consent and pick at least one restriction.

## Database

| Command | What it does |
|---|---|
| `supabase db push` | Applies new migrations to the Supabase database |
| `npm run db:types` | Regenerates `lib/database.types.ts` after a migration |
| `npm run db:seed` | Fills the knowledge base. Ingredients are synced from `lib/ingredients.ts`; terms, dishes and phrases are only added if missing, so Lab edits are kept |
| `npm run db:team -- add <email>` | Gives an account the team role (Lab access). Also `remove <email>` and `list` |
| `npm run lab:import -- <folder> --as <username> [--suggest]` | Adds a folder of photos to the Lab as test photos (metadata removed, ~70 % test set / 30 % knowledge base only, no duplicates); `--suggest` pre-fills the answers with a model, to be checked in the Lab |
| `npm run db:test-rls` | Checks the access rules for a logged-out visitor, a normal user and a team member (throwaway accounts) |
| `npm run db:test-user -- <email> <password>` | Creates a confirmed test account (deletes it first if it exists) |
| `npm run db:demo-users` | Creates or resets the four demo accounts (needs `DEMO_PASSWORD` in `.env.local`) |
| `npm test` | Runs the unit tests (rule engine, matching, Lab metrics, study scoring) |

All tables from the brief exist, with Row Level Security on every table:
- Users read and change only their own profile (nickname, restrictions, consent date). Restrictions can't be stored without consent.
- Everyone logged in reads ingredients, ingredient terms, **verified** dishes and all staff phrases (unreviewed ones are marked in the app). A3 reads draft dishes on the server.
- Only the team writes the knowledge base and reads/writes the Lab tables, feedback and study responses.
- Logged-out visitors can only submit the anonymous study.

## Scanning

1. The photo is shrunk and re-encoded as JPEG **in the browser** (`lib/resize-image.ts`), which removes EXIF/GPS data.
2. `POST /api/scan` (`app/api/scan/route.ts`) checks login, consent and the daily limit (`SCAN_DAILY_LIMIT`, default 30, table `scan_quota`).
3. One approach reads the photo: **A3 for users** (default); the team can switch to A1 or A2 on the scan screen. No approach ever sees the user's restrictions.
4. The rule engine (`lib/verdict.ts`) decides OK / Check / Avoid for each item.
5. Only anonymous numbers go to `scan_stats` (approach, kind, item count, latency, cost). **The photo is never stored.**

| Variable | What it is |
|---|---|
| `OPENAI_API_KEY` | OpenAI key (secret, server only) |
| `LLM_MODEL` | Model name, e.g. `gpt-6.1-sol` (cheaper: `gpt-6-luna`) |
| `LLM_PRICE_INPUT_PER_M` / `LLM_PRICE_OUTPUT_PER_M` | USD per 1M tokens, only for the cost statistics |
| `SCAN_DAILY_LIMIT` | Scans per user per day (default 30) |

### A2 – vision model

`lib/approaches/a2.ts` sends the photo to an OpenAI vision model (`LLM_MODEL`) with structured output; the answer is validated with zod (one retry). The model lists items and likely ingredients, also hidden ones.

### A3 – hybrid (default)

`lib/approaches/a3.ts`: the vision model reads the photo as in A2 (items in menu order, menu numbers, English names, a short description each). Then every menu item is matched against the dish knowledge base (character bigrams on the Chinese name and aliases, `lib/a3-match.ts`, minimum `A3_MIN_SIMILARITY`, default 0.75). **With a match, the ingredients come from our dish entry, not from the model.** Without one, the model's estimate stays and "Details" says "Not in our dish database yet – ingredients estimated by AI". Food labels keep the ingredients read from the label. Draft dishes are used too; the result says "Entry not verified yet".

(The first A3 from milestone 6 used OCR + a text-only model; it found titles and descriptions badly and was replaced in milestone 6b.)

### Results

A scan can have **up to 4 photos** of one long menu (picked together or added one by one); they are shrunk together below 4 MB, sent in one request and read as one menu (each photo counts as one scan for the daily limit). The answer is **streamed**: `POST /api/scan` returns JSON lines (`application/x-ndjson`), one `item` event per dish as soon as the model has finished it, then `done` (or `error`). Errors before the scan starts (login, limit, photo) are normal JSON with a status code.

Items are numbered in menu order; a number printed on the menu is shown next to the name ("No. 12"). Each card shows the verdict with reasons; "Details" lists the ingredients and (A3) the dish entry. **Ask staff** opens a full-screen card for that dish: the question for the user's restrictions (table `staff_phrases`; unreviewed phrases are marked), questions written for this dish on request, and the translator. **Report mistake** stores a short report in `feedback` (only the team can read it).

More on the results screen:
- **Prices:** shown in HK$ and, if the user picked a currency (Profile → Currency, about 30 currencies), approximately in that currency. Rates: European Central Bank via frankfurter.dev (free, no key), loaded once a day; the date of the rate is shown.
- **Eating with friends:** before scanning, extra restrictions can be picked ("Vegan", "Halal" …). They are only used for that scan; each card shows the verdict per friend restriction.
- **Categories:** every dish gets a kind (drink, snack & dim sum, main, soup, side, dessert, set meal …) shown as a coloured chip with an icon.
- **Order helper:** "Add to order" on each dish, quantity and requests that fit the kind of dish (`lib/order.ts`: drinks 走冰/少甜/熱/凍, mains 走蔥/走辣/少油 …), plus own requests that the translator turns into the kitchen's short form (`mode: request`, e.g. "no bean sprouts" → 走芽菜; allergies are kept). Then a big card in Chinese, grouped by kind of dish, with quantities, requests, the total and the user's restrictions (the allergy card); below it the translator, for when something is sold out or a request is not possible. Nothing is ordered or paid in the app.
- **Last result** stays on the phone (localStorage) and can be reopened from the scan screen. Removed on logout and account deletion.
- **Lexicon link** on dishes that are verified in the database.

### Ask staff (translator)

`/ask` and the card per dish: the student types or speaks English → spoken Hong Kong Cantonese (Traditional Chinese + Jyutping), shown big for the staff; the staff speaks or types their answer → English. `POST /api/translate` (`mode`: `say`, `listen`, `dish`), OpenAI for translation (`TRANSLATE_MODEL`) and speech-to-text (`TRANSCRIBE_MODEL`). Limit `TRANSLATE_DAILY_LIMIT` (default 100, table `usage_quota`). Audio and text are never stored. Ready-made phrases per restriction plus general ones (`restriction_key = 'general'`). **My allergy card**: one text in Cantonese with all of the user's restrictions (`mode: card`), written once and then kept on the phone. **Offline:** the service worker keeps the Ask-staff page and the app's static files; without a connection every page opens Ask staff (ready-made phrases and the allergy card work, translating needs a connection).

## Lab evaluation

- **Runs** (`/lab/runs`): one approach (A1, A2, A3) over the test-set photos. The browser sends the photos one by one (two at a time), so no request runs longer than one model call; a run can be stopped and continued, failed photos tried again. A result is **reused** for the same photo, approach and config (model; for A3 also the number of dishes and their last change; for A1 the OCR threshold and number of terms), so a rerun costs nothing. Reused results keep their original time and cost.
- **Google Lens baseline**: a run of type "Google Lens (by hand)". For every item that is unsuitable for some restriction, a team member answers whether the Google Lens translation alone would let a student notice it.
- **Review** (`/lab/runs/[run]/[photo]`): the correct items next to what the approach found. Matching is automatic (character bigrams of the Chinese text, one-to-one, at least 0.5) and can be corrected by hand; "English name correct?" gives the translation accuracy.
- **Results** (`/lab/results`): the latest run of each approach (or any picked run), on **checked** test photos only. Metrics are computed on every view (`lib/lab-metrics.ts`, unit-tested), never stored:
  - *Safety recall*: over all (item, unsuitable restriction) pairs, the share not shown as OK; items the approach did not find count as failures. Target 95 %.
  - *Dangerous greens*: those failures, with links to inspect them.
  - *Warning precision*: of all Check/Avoid verdicts (found items × every restriction), the share that was needed. *Check rate*: share of Check verdicts. Note: non-halal meat is a Check for halal by design, so it lowers the precision for halal.
  - *Items found*, *correct names*, *time per photo* (median, p95), *cost per photo*.
  - Broken down by kind, restriction and item tag (slang, handwritten, hidden ingredient).
- **Export**: CSV of all metrics and of every item and verdict; every chart as SVG or PNG.

## Demo accounts

Normal users (no Lab), already onboarded, for the presentation and testing. Created or reset with `npm run db:demo-users`; all four use the password in `DEMO_PASSWORD` (`.env.local` only, shared with the team privately, never in Git).

| Restrictions | Email |
|---|---|
| Lactose | `demo.lactose@wtfood.maximilian-schiller.com` |
| Vegan | `demo.vegan@wtfood.maximilian-schiller.com` |
| Halal | `demo.halal@wtfood.maximilian-schiller.com` |
| Peanut, tree nuts | `demo.peanut@wtfood.maximilian-schiller.com` |

## Demo mode

**Lab → Demo mode** (`/lab/demo`): pick a photo and restrictions, then A1, A2 and A3 scan it at the same time and fill three columns live (items, verdicts, time, cost). Each column is a real scan against the team member's daily limit.

## User study

- **`/study`** (public, no login): consent, then 3 real menus from our collection (`public/study/`, own photos, metadata removed), each with a scenario (shellfish allergy, no pork, vegetarian). For 4 dishes per menu the participant chooses *Order / Ask staff first / Don't order* and rates their confidence (1–5): first with the photo only (any tool they normally use), then with WTFood's result. Then: how easy to understand, would they use it, background and own restriction (optional), comment. Stored anonymously in `study_responses` (no user id).
- WTFood's results in the study are fixed (`lib/study.ts`): generated once with the real A3 pipeline, so every participant sees the same.
- **Lab → User study** (`/lab/study`): participants, share confident with WTFood (average confidence ≥ 4/5, target 85 %) vs. photo only, correct choices and unsafe dishes ordered before → after, chart, comments, CSV export.

## Feedback

**Lab → Feedback** (`/lab/feedback`): reports from "Report mistake" (dish, verdict shown, approach, comment; not who sent it). "Knowledge base" opens the dish search with the dish's text; "Done" deletes the report.

## OCR service and A1

- `ocr-service/` is a small Python service (FastAPI + PaddleOCR's PP-OCRv6 models via RapidOCR / ONNX Runtime) that returns the text lines of a photo in about 2–4 seconds. It runs on **Google Cloud Run** (project `wtfood-ocr-967027`, region us-east4), only while requests come in; a budget alert at 1 EUR/month is set. Deploy guide: `ocr-service/README.md`.
- **A1** (`lib/approaches/a1.ts`, `lib/a1-text.ts`) is the baseline without any AI model: OCR → one item per menu line (prices and titles removed) or, for labels, the ingredient list and allergen statements → DeepL translation → dictionary lookup in `ingredient_terms` (longest term first, so 魚蛋 is not 蛋). Items read with low confidence (`OCR_MIN_CONFIDENCE`, default 0.7) get "Check".
- Team members can switch between A1, A2 and A3 on the scan screen; normal users always get A3.

| Variable | What it is |
|---|---|
| `OCR_URL` | Cloud Run address of the OCR service (public) |
| `OCR_API_KEY` | Secret key the OCR service requires (same value on Cloud Run) |
| `OCR_MIN_CONFIDENCE` | Below this OCR confidence an item gets "Check" (default 0.7) |
| `DEEPL_API_KEY` | DeepL API Free key for A1 translation (secret) |
| `A3_MIN_SIMILARITY` | A3: minimum similarity for a dish match (default 0.75) |
| `GT_MODEL` | Lab: model for suggested ground truth (default: `LLM_MODEL`) |
| `TRANSLATE_MODEL` | Translator model, e.g. `gpt-6-luna` (default: `LLM_MODEL`) |
| `TRANSCRIBE_MODEL` | Speech-to-text model (default `gpt-transcribe`) |
| `TRANSLATE_DAILY_LIMIT` | Translations per user per day (default 100) |

## Rule engine

`lib/verdict.ts` turns a dish's ingredients (each with a certainty: listed, always, usually, sometimes) into a verdict for the user's restrictions:

| Situation | Verdict |
|---|---|
| Forbidden ingredient, certainty listed / always / usually | **Avoid** ("Contains peanut") |
| Forbidden ingredient, certainty sometimes | **Check** ("May contain lard") |
| Halal: meat or gelatin (slaughter unknown) | **Check** ("Ask if the chicken is halal") |
| Not recognised, no ingredients, low OCR confidence, no knowledge-base match, unknown ingredient | **Check** ("Unknown – please ask staff") |
| Otherwise | **OK** |

A model never decides OK directly.

## Hosting

- **GitHub:** `mws069/WTFood` (private). One branch and pull request per milestone.
- **Vercel:** project `wtfood` (team msk-management). Every push to `main` deploys the live version; every pull request gets a preview URL.
- **Supabase:** project `WTFood` (Frankfurt, eu-central-1). Email + password login; password reset emails via our own SMTP sender.
- **Secrets** live only in `.env.local`, the Vercel environment variables and (later) the OCR server's env file. `.env.example` lists all names without values.
