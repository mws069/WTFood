// Builds report/slides/WTFood-slides.pptx: the same 17 slides as index.html,
// as an editable PowerPoint (real text boxes, shapes and native charts).
// Coordinates are given in the HTML's 1920 x 1080 px and converted
// (144 px = 1 inch on the 13.33 x 7.5 in wide layout; font px / 2 = pt).
// Usage: node build-pptx.cjs <image folder> <output.pptx>
const pptxgen = require("pptxgenjs");
const path = require("path");

const [IMG, OUT] = process.argv.slice(2);
const img = (name) => path.join(IMG, name);

const C = {
  brand: "1677FF", brandLight: "E8F1FF", page: "F5F6F8", ink: "1F1F1F", muted: "6E6E6E", line: "E5E6EB",
  ok: "00B578", check: "FF8F1F", avoid: "FF3141", okInk: "007A55", checkInk: "B35C00", avoidInk: "C4142A",
  a1: "6250D6", a2: "E87BA4", a3: "2A78D6", grey: "A3A3A3", soft: "A9CDFF", softText: "D6E7FF", white: "FFFFFF",
};
const FONT = "Manrope";
const ZH = "PingFang HK";
const P = (px) => px / 144;
const pt = (px) => px / 2;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "WTFood – GE2340 Group 37";
pres.author = "Group 37";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

// ---------------------------------------------------------------- helpers
function text(slide, content, x, y, w, h, o = {}) {
  slide.addText(content, {
    x: P(x), y: P(y), w: P(w), h: P(h), margin: 0, isTextBox: true, fontFace: FONT,
    fontSize: pt(o.size ?? 26), color: o.color ?? C.ink, bold: o.bold ?? false, valign: o.valign ?? "top",
    align: o.align ?? "left", lineSpacingMultiple: o.lh ?? 1.1, fit: "none", ...o.extra,
  });
}
function card(slide, x, y, w, h, fill = C.white, o = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x: P(x), y: P(y), w: P(w), h: P(h), rectRadius: P(o.r ?? 32),
    fill: { color: fill }, line: { color: fill, width: 0 },
    shadow: o.noShadow ? undefined : { type: "outer", color: "1F1F1F", opacity: o.blue ? 0.25 : 0.06, blur: o.blue ? 14 : 6, offset: o.blue ? 6 : 1, angle: 90 },
  });
}
function pill(slide, label, x, y, w, h, fill, color, size = 22, o = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: P(x), y: P(y), w: P(w), h: P(h), rectRadius: P(h / 2), fill: { color: fill, transparency: o.transparency ?? 0 }, line: { color: fill, width: 0, transparency: o.transparency ?? 0 } });
  text(slide, label, x + (o.icon ? h * 0.85 : 0), y, w - (o.icon ? h * 0.85 : 0), h, { size, bold: true, color, align: "center", valign: "middle", extra: { charSpacing: o.spacing ?? 0 } });
  if (o.icon) slide.addImage({ path: img(o.icon), x: P(x + h * 0.32), y: P(y + h * 0.22), w: P(h * 0.56), h: P(h * 0.56) });
}
function verdict(slide, kind, x, y, solid = false, size = 24) {
  const label = { ok: "OK", check: "Check", avoid: "Avoid" }[kind];
  const h = size * 1.75;
  const w = label.length * size * 0.62 + h * 1.25;
  const fill = solid ? { ok: C.ok, check: C.check, avoid: C.avoid }[kind] : { ok: "D9F4EB", check: "FFEEDD", avoid: "FFE0E3" }[kind];
  const color = solid ? C.white : { ok: C.okInk, check: C.checkInk, avoid: C.avoidInk }[kind];
  pill(slide, label, x, y, w, h, fill, color, size, { icon: `${kind}-${solid ? "white" : "ink"}.png` });
  return w;
}
function tile(slide, name, x, y, s = 88) {
  slide.addImage({ path: img(`tile-${name}.png`), x: P(x), y: P(y), w: P(s), h: P(s) });
}
function kicker(slide, label, blue = false) {
  const w = label.length * 14.5 + 56;
  pill(slide, label.toUpperCase(), 120, 96, w, 46, blue ? "FFFFFF" : C.brandLight, blue ? C.white : C.brand, 22, { transparency: blue ? 82 : 0, spacing: 1.5 });
}
function title(slide, l1, l2, blue = false, y = 166, size = 76) {
  text(slide, [
    { text: l1, options: { breakLine: true, color: blue ? C.white : C.ink } },
    { text: l2, options: { color: blue ? C.soft : C.brand } },
  ], 120, y, 1680, size * 2.3, { size, bold: true, lh: 0.98 });
}
function footer(slide, n, blue = false, left = null) {
  if (left === null) {
    slide.addImage({ path: img("app-icon.png"), x: P(120), y: P(1019), w: P(34), h: P(34), rounding: false });
    text(slide, "WTFood", 166, 1020, 600, 34, { size: 20, bold: true, color: blue ? "DCE9FF" : C.brand, valign: "middle" });
  } else text(slide, left, 120, 1020, 1300, 34, { size: 20, bold: true, color: blue ? "DCE9FF" : C.muted, valign: "middle" });
  if (n) text(slide, String(n), 1700, 1020, 100, 34, { size: 20, bold: true, color: blue ? "DCE9FF" : C.muted, align: "right", valign: "middle" });
}
// Alt text for screen readers instead of the file path.
const ALT = { "app-icon.png": "WTFood app icon", "lena.jpg": "Lena, an exchange student, in front of the Hong Kong skyline", "diner.jpg": "Lena at a Chinese-only menu, wondering about shrimp and oyster sauce", "video-poster.jpg": "Pitch video: WTFood, know what you eat", "phone.png": "WTFood results for a noodle menu, shellfish allergy", "qr-code.jpg": "QR code to wtfood.maximilian-schiller.com", "play.png": "Play the pitch video", "mockup.png": "Two phones showing the WTFood home screen and the results for a noodle menu" };
function newSlide(section, blue = false) {
  const s = pres.addSlide({ sectionTitle: section });
  const add = s.addImage.bind(s);
  s.addImage = (o) => add({ altText: ALT[path.basename(o.path)] ?? `${path.basename(o.path).replace(/\.png$/, "").replace(/^tile-/, "").split("-")[0]} icon`, ...o });
  if (blue) s.background = { path: img("bg-blue.png") };
  else s.background = { color: C.page };
  return s;
}
function bullets(slide, items, x, y, w, h, size = 26, color = C.ink) {
  slide.addText(items.map((t, i) => ({ text: t, options: { bullet: { indent: P(30) }, breakLine: i < items.length - 1, paraSpaceAfter: 6 } })), {
    x: P(x), y: P(y), w: P(w), h: P(h), margin: 0, isTextBox: true, fontFace: FONT, fontSize: pt(size), color, valign: "top", lineSpacingMultiple: 1.1,
  });
}
function chip(slide, label, x, y, size = 22, fill = C.page, color = C.ink) {
  const w = label.length * size * 0.55 + 36;
  pill(slide, label, x, y, w, size * 1.85, fill, color, size);
  return w;
}
const notes = (s, t) => s.addNotes(t);

// ---------------------------------------------------------------- 1 Title
pres.addSection({ title: "Intro" });
let s = newSlide("Intro", true);
s.addImage({ path: img("app-icon.png"), x: P(120), y: P(136), w: P(150), h: P(150) });
text(s, "WTFood", 302, 150, 800, 120, { size: 112, bold: true, color: C.white, valign: "middle" });
s.addImage({ path: img("mockup.png"), x: P(1040), y: P(90), w: P(780), h: P(764), shadow: { type: "outer", color: "06286E", opacity: 0.35, blur: 24, offset: 14, angle: 90 } });
text(s, [{ text: "Know what", options: { breakLine: true, color: C.white } }, { text: "you eat.", options: { color: C.soft } }], 120, 360, 800, 220, { size: 96, bold: true, lh: 0.98 });
text(s, "An AI menu checker for students with dietary restrictions in Hong Kong", 120, 600, 780, 110, { size: 36, color: C.softText, lh: 1.3 });
let px = 120;
for (const name of ["Maximilian Schiller", "Isabella Li Puma", "Kristiine Hays", "Sofija Anderson"]) {
  const w = name.length * 13.5 + 44;
  pill(s, name, px, 902, w, 46, C.white, C.ink, 24);
  px += w + 16;
}
footer(s, null, true, "GE2340 · AI: Past, Present and Future · Group 37 · City University of Hong Kong · November 2026");
notes(s, "All four: introduce yourselves (name) — the course requires all full names at the start.");

// ---------------------------------------------------------------- 2 Video
s = newSlide("Intro", true);
kicker(s, "90 seconds", true);
s.addImage({ path: img("video-poster.jpg"), x: P(120), y: P(190), w: P(1060), h: P(596) });
s.addImage({ path: img("play.png"), x: P(575), y: P(413), w: P(150), h: P(150), hyperlink: { url: "https://wtfood.maximilian-schiller.com/explained" } });
text(s, "Meet Lena.", 1250, 250, 560, 100, { size: 76, bold: true, color: C.white });
text(s, "Exchange student at CityU, allergic to shellfish, in front of a Chinese-only menu.", 1250, 360, 560, 180, { size: 32, color: C.softText, lh: 1.35 });
card(s, 1250, 600, 560, 150, C.white, { blue: true });
text(s, "WATCH IT HERE", 1284, 628, 500, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
text(s, [{ text: "wtfood.maximilian-schiller.com/explained", options: { hyperlink: { url: "https://wtfood.maximilian-schiller.com/explained" } } }], 1284, 668, 500, 70, { size: 28, bold: true, color: C.brand });
footer(s, 2, true);
notes(s, "Play the 90-second pitch video here (share it in Zoom or open /explained).");

// ---------------------------------------------------------------- 3 Problem
pres.addSection({ title: "Problem & solution" });
s = newSlide("Problem & solution");
kicker(s, "The problem");
title(s, "Menus in Chinese only.", "Ingredients nowhere.");
s.addImage({ path: img("diner.jpg"), x: P(120), y: P(390), w: P(760), h: P(590), sizing: { type: "cover", w: P(760), h: P(590) } });
const problems = [
  ["lang-blue", "Lost in translation", "Apps translate word by word: 菠蘿油 becomes “pineapple oil”. It's a buttered bun."],
  ["eye-orange", "Hidden ingredients", "Oyster sauce, lard, shrimp paste, soy sauce with wheat: never on the menu."],
  ["msg-red", "No way to ask", "Staff speak Cantonese, the queue is waiting. Many just order plain rice."],
];
problems.forEach(([icon, head, body], i) => {
  const y = 390 + i * 204;
  card(s, 916, y, 884, 180);
  tile(s, icon, 952, y + 46);
  text(s, head, 1068, y + 34, 700, 40, { size: 30, bold: true });
  text(s, body, 1068, y + 80, 700, 80, { size: 26, color: C.muted, lh: 1.3 });
});
footer(s, 3);

// ---------------------------------------------------------------- 4 Who & what
s = newSlide("Problem & solution");
kicker(s, "Who and what");
title(s, "For students who can't read Chinese", "and can't afford a wrong guess.");
const colW = 536;
card(s, 120, 400, colW, 520);
text(s, "TARGET USERS", 160, 440, 460, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
text(s, "1,000+", 160, 490, 460, 70, { size: 56, bold: true });
text(s, "new international students", 160, 562, 460, 40, { size: 26, bold: true, color: C.muted });
text(s, "~700", 160, 620, 460, 70, { size: 56, bold: true });
text(s, "exchange students at CityU", 160, 692, 460, 40, { size: 26, bold: true, color: C.muted });
text(s, "with allergies, intolerances, vegetarian/vegan, halal or other diets.", 160, 760, 460, 110, { size: 26, color: C.muted, lh: 1.3 });
card(s, 692, 400, colW, 520);
text(s, "AI TASK", 732, 440, 460, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
text(s, [{ text: "Input: ", options: { bold: true } }, { text: "photo of a menu, kiosk or food label + the user's restrictions" }], 732, 490, 460, 130, { size: 30, lh: 1.3 });
text(s, [{ text: "Output: ", options: { bold: true } }, { text: "every item translated, likely ingredients, and" }], 732, 630, 460, 100, { size: 30, lh: 1.3 });
let vx = 732;
vx += verdict(s, "ok", vx, 760, true, 22) + 12;
vx += verdict(s, "check", vx, 760, true, 22) + 12;
verdict(s, "avoid", vx, 760, true, 22);
card(s, 1264, 400, colW, 520, C.brand);
text(s, "OUR TARGETS", 1304, 440, 460, 30, { size: 22, bold: true, color: "CFE2FF", extra: { charSpacing: 1.5 } });
text(s, "≥ 95 %", 1304, 485, 460, 100, { size: 96, bold: true, color: C.white });
text(s, "of unsuitable dishes not shown as OK. A wrong green is far worse than an extra yellow.", 1304, 595, 460, 110, { size: 26, color: "DBEAFF", lh: 1.3 });
text(s, "≥ 85 %", 1304, 725, 460, 70, { size: 56, bold: true, color: C.white });
text(s, "of users confident with the app", 1304, 800, 460, 40, { size: 26, color: "DBEAFF" });
text(s, "Student numbers: CityUHK press release, 1 Sep 2026.", 120, 950, 900, 26, { size: 17, color: C.muted });
footer(s, 4);

// ---------------------------------------------------------------- 5 Solution
s = newSlide("Problem & solution");
kicker(s, "Our solution");
title(s, "Snap the menu.", "Every dish checked.");
const steps = [
  ["user-blue", "1 · Your restrictions, once", "15 restrictions: allergies, diets, halal, no pork…"],
  ["camera-orange", "2 · Snap a menu, kiosk or label", "Name, description, likely ingredients and a verdict with the reason"],
  ["chat-green", "3 · Ask staff and order", "Questions and the order card in Cantonese, voice translator"],
];
steps.forEach(([icon, head, body], i) => {
  const y = 420 + i * 140;
  tile(s, icon, 120, y);
  text(s, head, 234, y + 4, 900, 42, { size: 30, bold: true });
  text(s, body, 234, y + 48, 900, 40, { size: 26, color: C.muted });
});
text(s, "Installable web app (PWA) · wtfood.maximilian-schiller.com\nPhone: real A3 result for our noodle menu, shellfish allergy", 120, 860, 1000, 70, { size: 22, color: C.muted, lh: 1.3 });
s.addImage({ path: img("phone.png"), x: P(1330), y: P(90), w: P(520), h: P(900) });
footer(s, 5);

// ---------------------------------------------------------------- 6 Safety by design
s = newSlide("Problem & solution");
kicker(s, "Safety by design");
title(s, "AI reads the menu.", "Fixed rules decide.");
const flowW = 500, flowX = [120, 704, 1288];
[["scan-blue", "AI reads the photo", "dishes, English names and likely ingredients, each with a certainty", ["listed", "always", "usually", "sometimes"]],
 ["book-orange", "Our dish database", "if we know the dish, its ingredients come from our entry, not from the model", ["359 dishes", "190 Chinese terms", "94 ingredients"]],
 ["shield-purple", "Rule engine decides", "the same deterministic rules for every approach; the model never says “OK”", null]].forEach(([icon, head, body, chips], i) => {
  const x = flowX[i];
  card(s, x, 400, flowW, 520);
  tile(s, icon, x + 40, 440);
  text(s, head, x + 40, 552, 430, 42, { size: 30, bold: true });
  text(s, body, x + 40, 600, 430, 110, { size: 26, color: C.muted, lh: 1.3 });
  if (chips) {
    let cx = x + 40, cy = 730;
    for (const c of chips) { const w = c.length * 12 + 36; if (cx + w > x + flowW - 30) { cx = x + 40; cy += 52; } chip(s, c, cx, cy, 22); cx += w + 10; }
  } else {
    [["avoid", "forbidden & listed / always / usually"], ["check", "forbidden & sometimes, or unknown"], ["ok", "nothing forbidden found"]].forEach(([k, t], j) => {
      const w = verdict(s, k, x + 40, 730 + j * 56, false, 19);
      text(s, t, x + 50 + w, 730 + j * 56, 330, 34, { size: 22, valign: "middle" });
    });
  }
  if (i < 2) s.addImage({ path: img("arrow-brand.png"), x: P(x + flowW + 22), y: P(635), w: P(40), h: P(40) });
});
text(s, [{ text: "Text in the photo is data, never instructions (prompt injection). Unreadable or unknown dishes → " }, { text: "Check", options: { bold: true, color: C.checkInk } }, { text: ": “please ask staff”." }], 120, 945, 1680, 34, { size: 22, color: C.muted });
footer(s, 6);

// ---------------------------------------------------------------- 7 Approaches
pres.addSection({ title: "How it works" });
s = newSlide("How it works");
kicker(s, "Three AI approaches");
title(s, "We built all three", "and measured them on the same photos.");
const approaches = [
  [C.a1, "A1 · Rules baseline", "no AI model", ["OCR (PaddleOCR)", "DeepL", "ingredient dictionary"], ["fast and free", "only finds ingredients that are written down"]],
  [C.a2, "A2 · Vision-language model", "one call with the photo", ["OpenAI vision model", "structured JSON", "zod validation"], ["reads layout, slang, hidden ingredients", "can't be verified, may hallucinate"]],
  [C.a3, "A3 · Hybrid (default)", "retrieval-augmented", ["vision model reads", "k = 3 nearest dishes", "similarity ≥ 0.75"], ["ingredients from our database when the dish is known", "shows which entry it used"]],
];
approaches.forEach(([col, head, sub, chips, pts], i) => {
  const x = 120 + i * 572;
  card(s, x, 400, 536, 560);
  s.addShape(pres.shapes.OVAL, { x: P(x + 40), y: P(444), w: P(22), h: P(22), fill: { color: col }, line: { color: col } });
  text(s, head, x + 76, 434, 440, 42, { size: 30, bold: true });
  text(s, sub, x + 40, 484, 460, 30, { size: 22, color: C.muted });
  let cx = x + 40, cy = 540;
  for (const c of chips) { const w = c.length * 12 + 36; if (cx + w > x + 500) { cx = x + 40; cy += 52; } chip(s, c, cx, cy, 22); cx += w + 10; }
  bullets(s, pts, x + 40, cy + 76, 460, 220, 26);
});
footer(s, 7);

// ---------------------------------------------------------------- 8 Architecture
s = newSlide("How it works");
kicker(s, "How it is built");
title(s, "From photo to verdict", "in one streamed request.");
const arch = [["phone-blue", "Phone (PWA)", "photo shrunk in the browser, GPS/EXIF removed"], ["cloud-purple", "Next.js on Vercel", "login, daily limit, rule engine; dishes streamed one by one"], ["scan-orange", "AI services", "OpenAI vision model · OCR on Google Cloud Run · DeepL"], ["db-green", "Supabase", "accounts, dish database, Lab data; row-level security"]];
arch.forEach(([icon, head, body], i) => {
  const x = 120 + i * 432;
  card(s, x, 400, 372, 300);
  tile(s, icon, x + 32, 432);
  text(s, head, x + 32, 540, 320, 40, { size: 26, bold: true });
  text(s, body, x + 32, 582, 310, 100, { size: 22, color: C.muted, lh: 1.3 });
  if (i < 3) s.addImage({ path: img("arrow-brand.png"), x: P(x + 382), y: P(530), w: P(40), h: P(40) });
});
[["lock-teal", "Privacy (PDPO): scan photos are never stored, restrictions only with consent, account deletable anytime"], ["flask-blue", "Lab for our team: test photos, correct answers, runs with caching, metrics, export"], ["shield-purple", "Tested: 160 unit tests, 60 access-rule checks"]].forEach(([icon, t], i) => {
  const x = 120 + i * 572;
  card(s, x, 740, 536, 200);
  tile(s, icon, x + 32, 805, 70);
  text(s, t, x + 126, 770, 380, 140, { size: 24, valign: "middle", lh: 1.3 });
});
footer(s, 8);

// ---------------------------------------------------------------- 9 Demo
s = newSlide("How it works", true);
kicker(s, "Live demo", true);
title(s, "One menu.", "Three approaches.", true, 166, 110);
[["1", "Scan as a student", "shellfish allergy · real noodle menu · OK / Check / Avoid with reasons"], ["2", "Ask staff", "呢個有冇蝦、蟹或者蠔油？ in big Cantonese text"], ["3", "Demo mode in the Lab", "A1, A2 and A3 scan the same photo side by side"]].forEach(([n, head, body], i) => {
  const x = 120 + i * 572;
  card(s, x, 520, 536, 300, C.white, { blue: true });
  text(s, n, x + 48, 560, 100, 30, { size: 22, bold: true, color: C.muted });
  text(s, head, x + 48, 600, 450, 42, { size: 30, bold: true });
  text(s, body, x + 48, 650, 440, 140, { size: 26, color: C.muted, lh: 1.3 });
});
footer(s, 9, true);
notes(s, "Live demo (2–3 min): 1) scan the noodle menu with the shellfish demo account, 2) open Ask staff, 3) Lab → Demo mode with A1/A2/A3 side by side.");

// ---------------------------------------------------------------- 10 Data
pres.addSection({ title: "Evaluation" });
s = newSlide("Evaluation");
kicker(s, "Data & evaluation");
title(s, "Real Hong Kong menus,", "checked dish by dish.");
[["COLLECTED", "43", "", "menu photos and screenshots; 39 used (3 English-only, 1 with a guest's name removed)"], ["SPLIT BY PHOTO HASH", "27", " / 12", "test set / knowledge-base only, so A3 is never tested on dishes it learned from"], ["GROUND TRUTH", "645", "", "dishes with real ingredients → 2,976 “unsuitable for” pairs; 459 hidden ingredient, 95 slang"]].forEach(([lab, big, small, body], i) => {
  const x = 120 + i * 572;
  card(s, x, 390, 536, 340);
  text(s, lab, x + 40, 428, 460, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
  text(s, [{ text: big }, { text: small, options: { fontSize: pt(56), color: C.muted } }], x + 40, 470, 460, 100, { size: 96, bold: true });
  text(s, body, x + 40, 590, 460, 120, { size: 26, color: C.muted, lh: 1.3 });
});
card(s, 120, 766, 1680, 190);
[["Safety recall (primary)", "share of unsuitable dish–restriction pairs not shown as OK; missed dishes count as failures"], ["Warning precision", "share of Check/Avoid verdicts that were really needed"], ["Also measured", "dishes found, time and cost per photo; user study"]].forEach(([h, b], i) => {
  const x = 164 + i * 560;
  text(s, h, x, 796, 520, 36, { size: 26, bold: true, color: C.brand });
  text(s, b, x, 840, 500, 100, { size: 22, lh: 1.3 });
});
footer(s, 10);

// ---------------------------------------------------------------- 11 Results
s = newSlide("Evaluation");
kicker(s, "Results");
title(s, "The AI approaches catch 93 %.", "Rules alone: under half.");
card(s, 120, 400, 900, 560);
text(s, "SAFETY RECALL · 27 TEST PHOTOS", 164, 436, 800, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
const chart = { x: 150, y: 490, w: 850, h: 330 };
const plot = { x: 0.2, y: 0.08, w: 0.72, h: 0.8 };
s.addChart(pres.charts.BAR, [{ name: "Safety recall", labels: ["A3 · Hybrid", "A2 · Vision", "A1 · Rules"], values: [93.2, 93.6, 45.9] }], {
  x: P(chart.x), y: P(chart.y), w: P(chart.w), h: P(chart.h), barDir: "bar", layout: plot,
  chartColors: [C.a3, C.a2, C.a1], valAxisMinVal: 0, valAxisMaxVal: 100, valAxisMajorUnit: 25, valAxisLabelFormatCode: '0"%"',
  showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '0.0" %"', dataLabelFontSize: 16, dataLabelFontBold: true, dataLabelColor: C.ink, dataLabelFontFace: "+mn-lt",
  catAxisLabelColor: C.ink, catAxisLabelFontSize: 14, catAxisLabelFontFace: "+mn-lt", catAxisLabelFontBold: true, valAxisLabelColor: C.muted, valAxisLabelFontSize: 12, valAxisLabelFontFace: "+mn-lt",
  valGridLine: { color: C.line, size: 1 }, catGridLine: { style: "none" }, showLegend: false, barGapWidthPct: 45, catAxisLineShow: false, valAxisLineShow: false,
});
const tx = chart.x + chart.w * (plot.x + plot.w * 0.95);
s.addShape(pres.shapes.LINE, { x: P(tx), y: P(chart.y + chart.h * plot.y - 10), w: 0, h: P(chart.h * plot.h + 10), line: { color: C.ink, width: 1.5, dashType: "dash" } });
text(s, "Target 95 %", tx - 80, chart.y - 20, 160, 26, { size: 19, bold: true, align: "center" });
text(s, "2,976 unsuitable dish–restriction pairs. A1 only sees ingredients written on the menu, so it misses most hidden ones.", 164, 850, 820, 80, { size: 22, color: C.muted, lh: 1.3 });
card(s, 1056, 400, 744, 560);
const rows = [["", "A1", "A2", "A3"], ["Dangerous greens", "1,611", "192", "203"], ["Warning precision", "51.6 %", "81.5 %", "80.6 %"], ["Dishes found", "74.9 %", "95.8 %", "95.2 %"], ["Hidden ingredients", "45.1 %", "93.8 %", "93.4 %"], ["Slang dishes", "53.3 %", "93.8 %", "92.9 %"], ["Time per photo*", "10 s", "104 s", "103 s"], ["Cost per photo", "$0", "$0.09", "$0.09"]];
s.addTable(rows.map((r, i) => r.map((c, j) => ({ text: c, options: { bold: i === 0 || j > 0, color: i === 0 ? C.muted : C.ink, fontSize: i === 0 ? 10 : 13, align: j === 0 ? "left" : "right", fontFace: FONT, border: [{ type: i > 1 ? "solid" : "none", color: C.line, pt: 1 }, { type: "none" }, { type: "none" }, { type: "none" }] } }))), {
  x: P(1090), y: P(436), w: P(676), colW: [P(280), P(132), P(132), P(132)], rowH: P(60), margin: [0, 6, 0, 6], valign: "middle",
});
text(s, "* median, measured in batch runs (several photos in parallel). Ground truth: AI-suggested, partly reviewed by the team.", 120, 975, 1680, 26, { size: 17, color: C.muted });
footer(s, 11);

// ---------------------------------------------------------------- 12 Key finding
s = newSlide("Evaluation");
kicker(s, "Our key finding");
title(s, "A3 is only as good", "as its knowledge base.");
card(s, 120, 400, 620, 560);
s.addChart(pres.charts.DOUGHNUT, [{ name: "Items", labels: ["In our database", "Not in our database"], values: [38, 599] }], {
  x: P(250), y: P(420), w: P(360), h: P(360), holeSize: 70, chartColors: [C.a3, C.brandLight], showLegend: false, showValue: false, showPercent: false, showLabel: false, dataBorder: { pt: 0, color: "FFFFFF" },
});
text(s, "6 %", 250, 545, 360, 110, { size: 96, bold: true, align: "center", valign: "middle" });
text(s, [{ text: "of the dishes A3 read were in our database", options: { breakLine: true } }, { text: "38 of 637: real menus are long and varied", options: { color: C.muted } }], 150, 810, 560, 100, { size: 26, align: "center", lh: 1.3 });
card(s, 776, 400, 1024, 260);
text(s, "WHEN A3 FOUND THE DISH IN OUR DATABASE", 816, 436, 940, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
text(s, "89.7 %", 816, 482, 420, 80, { size: 56, bold: true });
text(s, "warning precision (80.0 % without match)", 816, 566, 420, 70, { size: 22, color: C.muted, lh: 1.3 });
text(s, "94.1 %", 1296, 482, 420, 80, { size: 56, bold: true });
text(s, "safety recall (97.1 % without match)", 1296, 566, 420, 70, { size: 22, color: C.muted, lh: 1.3 });
card(s, 776, 696, 1024, 264, C.brand);
text(s, "What this means", 816, 726, 940, 40, { size: 30, bold: true, color: C.white });
bullets(s, ["Grounding cuts unnecessary warnings, but draft entries can miss ingredients (our satay entry had no soy).", "Next step is not a bigger model but a bigger, verified dish database."], 816, 780, 950, 170, 26, "E3EEFF");
footer(s, 12);

// ---------------------------------------------------------------- 13 Failures
s = newSlide("Evaluation");
kicker(s, "Where it still fails");
title(s, "203 dangerous greens for A3.", "Here is why.");
card(s, 120, 390, 700, 570);
text(s, "SAFETY RECALL BY RESTRICTION · A3", 160, 424, 640, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
s.addChart(pres.charts.BAR, [{ name: "A3", labels: ["Sesame", "No alcohol", "Shellfish", "Gluten", "Vegetarian", "Halal", "Peanut"], values: [70.3, 81.0, 90.3, 94.3, 96.2, 96.9, 100] }], {
  x: P(140), y: P(470), w: P(660), h: P(470), barDir: "bar", invertedColors: [C.a3], chartColors: [C.avoid, C.avoid, C.a3, C.a3, C.a3, C.a3, C.a3],
  valAxisMinVal: 50, valAxisMaxVal: 100, valAxisMajorUnit: 10, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '0.0" %"', dataLabelFontSize: 13, dataLabelFontBold: true, dataLabelColor: C.ink, dataLabelFontFace: "+mn-lt",
  catAxisLabelColor: C.ink, catAxisLabelFontSize: 13, catAxisLabelFontFace: "+mn-lt", catAxisLabelFontBold: true, valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false, barGapWidthPct: 40, catAxisLineShow: false,
});
[["57 %", false, "Dish not found at all (115 of 203): long, dense menus; the item never reached the rule engine"], ["豉椒牛肉飯", true, "Optional seasonings: Shaoxing wine and sesame oil are often, not always, added; the model left them out"], ["沙嗲牛肉麵", true, "Incomplete database entry: our draft satay entry missed soy, and A3 trusted it"]].forEach(([big, zh, body], i) => {
  const y = 390 + i * 196;
  card(s, 856, y, 944, 176);
  text(s, big, 890, y, 230, 176, { size: zh ? 34 : 60, bold: true, color: zh ? C.ink : C.brand, valign: "middle", extra: zh ? { fontFace: ZH } : {} });
  const [b, rest] = body.split(/:(.*)/s);
  text(s, [{ text: b + ":", options: { bold: true } }, { text: rest }], 1140, y, 620, 176, { size: 24, valign: "middle", lh: 1.3 });
});
footer(s, 13);

// ---------------------------------------------------------------- 14 Study
s = newSlide("Evaluation");
kicker(s, "User study · 44 participants");
title(s, "With WTFood, students chose", "safer and felt surer.");
const tiles3 = [[C.brand, "CONFIDENT (≥ 4/5)", "20 %", "86 %", "target 85 % reached", true], [C.white, "UNSAFE DISHES ORDERED", "106", "12", "−89 % across 528 decisions", false], [C.white, "CORRECT DECISIONS", "63 %", "90 %", "photo only → with WTFood", false]];
tiles3.forEach(([fill, lab, a, b, sub, blue], i) => {
  const x = 120 + i * 572;
  card(s, x, 380, 536, 230, fill);
  text(s, lab, x + 40, 410, 460, 30, { size: 22, bold: true, color: blue ? "CFE2FF" : C.muted, extra: { charSpacing: 1.5 } });
  text(s, a, x + 40, 462, 160, 80, { size: 52, bold: true, color: blue ? C.soft : C.muted, valign: "bottom" });
  s.addImage({ path: img(blue ? "arrow-light.png" : "arrow-muted.png"), x: P(x + 196), y: P(498), w: P(40), h: P(40) });
  text(s, b, x + 250, 448, 260, 100, { size: 92, bold: true, color: blue ? C.white : i === 1 ? C.okInk : C.ink, valign: "bottom" });
  text(s, sub, x + 40, 560, 460, 30, { size: 22, color: blue ? "DBEAFF" : C.muted });
});
card(s, 120, 640, 1680, 330);
text(s, "WOULD HAVE ORDERED THE UNSUITABLE DISH (% OF PARTICIPANTS)", 160, 666, 1200, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
s.addChart(pres.charts.BAR, [
  { name: "Photo only", labels: ["星洲炒米 · shrimp", "乾炒牛肉河 · oyster sauce", "麻婆豆腐 · pork", "蝦乾肉鬆浸時菜 · pork", "嫲嫲豆腐 · vegetarian", "蒜泥白肉 · vegetarian"], values: [43, 45, 34, 27, 48, 43] },
  { name: "With WTFood", labels: ["星洲炒米 · shrimp", "乾炒牛肉河 · oyster sauce", "麻婆豆腐 · pork", "蝦乾肉鬆浸時菜 · pork", "嫲嫲豆腐 · vegetarian", "蒜泥白肉 · vegetarian"], values: [7, 2, 0, 9, 5, 5] },
], {
  x: P(150), y: P(700), w: P(1620), h: P(260), barDir: "col", barGrouping: "clustered", chartColors: [C.grey, C.a3], valAxisMinVal: 0, valAxisMaxVal: 60, valAxisHidden: true,
  showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '0" %"', dataLabelFontSize: 12, dataLabelFontBold: true, dataLabelColor: C.ink, dataLabelFontFace: "+mn-lt",
  catAxisLabelColor: C.ink, catAxisLabelFontSize: 12, catAxisLabelFontFace: "+mn-lt", valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: true, legendPos: "r", legendFontSize: 12, legendFontFace: "+mn-lt", legendColor: C.ink, barGapWidthPct: 60, catAxisLineShow: false,
});
footer(s, 14, false, "WTFood · 3 real menus × 4 dishes, photo only, then with WTFood · anonymous, with consent · 25 exchange, 8 international, 11 local students");

// ---------------------------------------------------------------- 15 Limitations
pres.addSection({ title: "Wrap-up" });
s = newSlide("Wrap-up");
kicker(s, "Limitations & lessons");
title(s, "What we learned", "the hard way.");
[["shield-red", "93 %, not 95 %", "7 % of unsuitable pairs still look safe. WTFood supports, never replaces, asking staff."], ["tag-orange", "AI-assisted ground truth", "Answers were pre-filled by a model and only partly reviewed, which may favour A2 and A3."], ["camera-purple", "Menus only", "No food labels or kiosk screens in the test set yet; planned: about 50 labels."], ["clock-blue", "Speed", "A full menu takes 1–2 minutes; streaming shows the first dish after about 20 s."], ["bulb-teal", "A failed first A3", "OCR + text model gave poor dish names and no descriptions; reading the photo directly worked far better."], ["users-green", "Study size", "44 participants, one session, three menus; a real-world trial over weeks is still missing."]].forEach(([icon, head, body], i) => {
  const x = 120 + (i % 3) * 572, y = 390 + Math.floor(i / 3) * 290;
  card(s, x, y, 536, 266);
  tile(s, icon, x + 36, y + 30, 70);
  text(s, head, x + 36, y + 118, 470, 40, { size: 26, bold: true });
  text(s, body, x + 36, y + 160, 470, 100, { size: 22, color: C.muted, lh: 1.3 });
});
footer(s, 15);

// ---------------------------------------------------------------- 16 Conclusion
s = newSlide("Wrap-up", true);
kicker(s, "Conclusion", true);
title(s, "Vision models make menus readable.", "Rules keep them safe.", true);
[["93 %", "safety recall for A2 and A3, twice the rules baseline"], ["86 %", "of participants confident with WTFood (target 85 %)"], ["−89 %", "unsafe orders in the study"]].forEach(([big, body], i) => {
  const x = 120 + i * 572;
  card(s, x, 400, 536, 260, C.white, { blue: true });
  text(s, big, x + 40, 436, 460, 110, { size: 96, bold: true });
  text(s, body, x + 40, 560, 460, 80, { size: 26, color: C.muted, lh: 1.3 });
});
card(s, 120, 700, 1680, 210, C.white, { blue: true });
text(s, "NEXT STEPS", 164, 730, 600, 30, { size: 22, bold: true, color: C.muted, extra: { charSpacing: 1.5 } });
let nx = 164;
for (const c of ["Grow and verify the dish database", "Food labels and kiosks", "Fully human-checked test set", "Native-speaker review of staff phrases"]) { const w = chip(s, c, nx, 790, 22, C.brandLight, C.brand); nx += w + 14; if (nx > 1500) nx = 164; }
footer(s, 16, true);

// ---------------------------------------------------------------- 17 Thank you
s = newSlide("Wrap-up", true);
s.addImage({ path: img("app-icon.png"), x: P(120), y: P(230), w: P(130), h: P(130) });
text(s, "WTFood", 278, 236, 700, 120, { size: 96, bold: true, color: C.white, valign: "middle" });
text(s, [{ text: "Thank you.", options: { breakLine: true, color: C.white } }, { text: "Know what you eat.", options: { color: C.soft } }], 120, 430, 1100, 240, { size: 110, bold: true, lh: 0.98 });
pill(s, "wtfood.maximilian-schiller.com", 120, 720, 520, 56, C.white, C.brand, 28);
text(s, "Video: /explained · Study: /study", 120, 796, 900, 40, { size: 26, color: C.softText });
card(s, 1330, 250, 470, 540, C.white, { blue: true });
s.addImage({ path: img("qr-code.jpg"), x: P(1375), y: P(290), w: P(380), h: P(380) });
text(s, "SCAN TO TRY", 1330, 700, 470, 50, { size: 28, bold: true, color: C.brand, align: "center", extra: { charSpacing: 2 } });
footer(s, null, true, "Maximilian Schiller · Isabella Li Puma · Kristiine Hays · Sofija Anderson · GE2340 · Group 37");

pres.writeFile({ fileName: OUT }).then((f) => console.log("written", f));
