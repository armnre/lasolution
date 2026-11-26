// @ts-nocheck
/* Mechanism line-art drawings ported from the original LAsolution build. Pure string generators: safe on server and client. */
const FA = "۰۱۲۳۴۵۶۷۸۹";
const fa = s => String(s).replace(/\d/g, d => FA[d]);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* ---------- drawings (original line art, no third-party images) ---------- */
function metal(color){ return color === "onyx" ? ["var(--onyx)","var(--onyx-edge)"] : ["var(--metal)","var(--metal-edge)"]; }
/* ===== mechanism drawings: original 2D line art, one per product family ===== */
const easeO = t => 1 - Math.pow(1 - t, 3), easeI = t => t * t, easeIO = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const clamp01 = v => Math.max(0, Math.min(1, v));
const SOFT = 0.13, POP = 0.22;
const STAGE_SETS = {
  soft: [[900, "در حال باز شدن", "open"], [700, "باز", "hold1"], [550, "در حال بسته شدن", "close"], [1000, "آرام‌بند فعال؛ بسته شدن نرم", "soft"], [700, "بسته", "hold0"]],
  spring: [[900, "در حال باز شدن", "open"], [700, "باز", "hold1"], [650, "بسته شدن با فنر لولا", "closeFull"], [700, "بسته", "hold0"]],
  tipon: [[350, "فشار روی درب", "push"], [450, "TIP-ON درب را باز می‌کند", "pop"], [700, "باز کردن با دست", "rest"], [700, "باز", "hold1"], [800, "بستن درب تا قفل شدن", "closeFull"], [700, "بسته", "hold0"]],
  tiponSoft: [[350, "فشار روی نمای کشو", "push"], [450, "TIP-ON کشو را بیرون می‌دهد", "pop"], [700, "بیرون کشیدن کشو", "rest"], [700, "باز", "hold1"], [550, "در حال بسته شدن", "close"], [1000, "آرام‌بند فعال؛ بسته شدن نرم", "soft"], [700, "بسته", "hold0"]],
  servo: [[450, "لمس نمای کشو", "touch"], [900, "موتور کشو را باز می‌کند", "open"], [700, "باز", "hold1"], [550, "در حال بسته شدن", "close"], [1000, "آرام‌بند فعال؛ بسته شدن نرم", "soft"], [700, "بسته", "hold0"]],
  slow: [[2600, "در حال باز شدن", "open"], [900, "باز", "hold1"], [1800, "در حال بسته شدن", "closeFull"], [700, "بسته", "hold0"]],
};
function stateAt(set, t){
  const S = STAGE_SETS[set], total = S.reduce((a, s) => a + s[0], 0);
  let x = t % total, i = 0; while (x > S[i][0]) { x -= S[i][0]; i++; }
  const f = Math.min(1, x / S[i][0]), k = S[i][2];
  const st = { p: 0, push: 0, pl: 0, damp: false, motor: false, touch: false, label: S[i][1] };
  if (k === "open") { st.p = set === "slow" ? easeIO(f) : easeO(f); st.motor = set === "servo"; }
  else if (k === "hold1") st.p = 1;
  else if (k === "close") st.p = 1 - easeI(f) * (1 - SOFT);
  else if (k === "soft") { st.p = SOFT * (1 - easeO(f)); st.damp = true; }
  else if (k === "closeFull") st.p = 1 - easeIO(f);
  else if (k === "push") st.push = Math.sin(Math.PI * f);
  else if (k === "pop") { st.p = POP * easeO(f); st.pl = easeO(f); }
  else if (k === "rest") st.p = POP + (1 - POP) * easeIO(f);
  else if (k === "touch") st.touch = true;
  if ((set === "tipon" || set === "tiponSoft") && ["rest", "hold1", "closeFull", "close", "soft"].includes(k)) st.pl = Math.min(1, st.p / POP);
  return st;
}
const REST = { p: 0, push: 0, pl: 0, damp: false, motor: false, touch: false, label: "" };

const n1 = v => (+v).toFixed(1);
const ptsS = a => a.map(p => n1(p[0]) + "," + n1(p[1])).join(" ");
function rotP(x, y, deg, c){ const a = deg * Math.PI / 180, dx = x - c[0], dy = y - c[1]; return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)]; }
const rr = (x, y, w, h, fill, stroke, rx = 0, extra = "") => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" ${extra}/>`;
const W = ["var(--board)", "var(--board-edge)"];
const MET = c => c === "onyx" ? { f: "var(--onyx)", e: "var(--onyx-edge)", lo: "var(--onyx-hi)" } : { f: "var(--metal)", e: "var(--metal-edge)", lo: "var(--metal-lo)" };
const FONT = 'font-family="Vazirmatn,Tahoma,sans-serif"';
function lbl(on, x1, y1, x2, y2, t, anchor = "end"){
  if (!on) return "";
  const dx = anchor === "end" ? -6 : anchor === "start" ? 6 : 0, dy = anchor === "middle" ? (y2 < y1 ? -7 : 17) : 5;
  return `<path d="M${n1(x1)} ${n1(y1)} L${n1(x2)} ${n1(y2)}" stroke="var(--text-muted)" stroke-width="1" fill="none"/><circle cx="${n1(x1)}" cy="${n1(y1)}" r="2.6" fill="var(--bronze)"/><text x="${n1(x2 + dx)}" y="${n1(y2 + dy)}" font-size="14" fill="var(--text-muted)" text-anchor="${anchor}" ${FONT}>\u202B${t}\u202C</text>`;
}
const statusTxt = (x, y, t) => `<text x="${x}" y="${y}" font-size="15" font-weight="700" fill="var(--bronze)" ${FONT}>${t ? "\u202B" + t + "\u202C" : ""}</text>`;
const angTxt = (x, y, a) => `<text x="${n1(x)}" y="${n1(y)}" font-size="19" font-weight="800" fill="var(--bronze)" text-anchor="middle" ${FONT}>${fa(a)}°</text>`;
const linkPath = (a, b, M) => `<path d="M${n1(a[0])} ${n1(a[1])} L${n1(b[0])} ${n1(b[1])}" stroke="${M.e}" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M${n1(a[0])} ${n1(a[1])} L${n1(b[0])} ${n1(b[1])}" stroke="${M.f}" stroke-width="6" stroke-linecap="round" fill="none"/>`;
const atRest = st => st.p === 0 && !st.push && !st.touch;

/* HINGES — plan view (horizontal section), as in Blum's planning drawings:
   side panel standing at the right, door across the front, plate + arm lying along the panel's inner face,
   cup sunk into the door's inner face beside the panel. */
function drawHinge(st, o){
  const M = MET(o.color), A = o.angle, th = A * st.p, P = [330, 262], k = o.kind;
  const shift = a => 16 * Math.min(1, a / 60), sh = shift(th), mv = (q, a) => [q[0], q[1] + shift(a)];
  const L = o.labels && atRest(st), tip = k === "tipon", x0 = tip ? 132 : 170;
  const fr = k === "angled" ? 28 : 0, FC = [350, 240], fx = (x, y) => rotP(x, y, fr, FC);
  const damper = !(k === "spring" || tip);
  let s = "";
  const gEnd = mv(rotP(x0, 257, -A, P), A), arcS = [P[0] - 120, P[1]], arcE = rotP(P[0] - 120, P[1], -A, P), mid = rotP(P[0] - 92, P[1], -A / 2, P);
  s += `<path d="M${P[0]} ${P[1] + 16} L${n1(gEnd[0])} ${n1(gEnd[1])}" stroke="var(--board-edge)" stroke-width="1.5" stroke-dasharray="6 6" fill="none"/>`;
  s += `<path d="M${n1(arcS[0])} ${n1(arcS[1])} A 120 120 0 ${A > 180 ? 1 : 0} 0 ${n1(arcE[0])} ${n1(arcE[1])}" stroke="var(--bronze)" stroke-width="1.5" fill="none"/>` + angTxt(mid[0], mid[1] + 7, A);
  // fixed side
  let fixed = rr(316, 30, 34, 210, ...W);
  if (k === "ff") fixed += rr(290, 212, 60, 28, ...W) + rr(266, 190, 26, 36, M.f, M.e, 5);
  else fixed += rr(304, 128, 12, 76, M.lo, M.e) + rr(284, 108, 20, 120, M.f, M.e, 6)
    + [142, 192].map(y => `<circle cx="294" cy="${y}" r="4.5" fill="var(--cream)" stroke="${M.e}" stroke-width="1.2"/><path d="M291 ${y} h6" stroke="${M.e}" stroke-width="1.4"/>`).join("");
  s += `<g transform="rotate(${fr} ${FC})">${fixed}</g>`;
  if (tip) {
    s += rr(136, 30, 34, 210, ...W) + rr(170, 196, 10, 40, "var(--metal-lo)", "var(--metal-edge)", 3);
    s += rr(172, 236 - 4 * st.push, 6, 4 + 26 * st.pl, "var(--bronze)", "var(--metal-edge)", 2);
  }
  // door (rotates about its outer hinge-side corner)
  let door = "";
  const cupFill = st.damp ? "var(--bronze)" : M.f;
  let cupAt;
  if (k === "alu") {
    door += rr(x0, 252, 300 - x0, 10, "var(--glass)", "var(--glass-edge)") + rr(300, 240, 52, 34, "var(--metal-hi)", "var(--metal-edge)") + rr(306, 240, 28, 12, cupFill, M.e, 4);
    cupAt = [318, 244];
  } else if (k === "ff") {
    door += rr(x0, 240, 352 - x0, 34, ...W) + rr(230, 240, 48, 18, cupFill, M.e, 5);
    cupAt = [262, 244];
  } else {
    door += rr(x0, 240, 352 - x0, 34, ...W) + rr(250, 240, 48, 18, cupFill, M.e, 5);
    cupAt = [288, 244];
  }
  if (damper) door += `<circle cx="${k === "ff" ? 254 : k === "alu" ? 320 : 274}" cy="${k === "alu" ? 246 : 249}" r="4" fill="none" stroke="${st.damp ? "var(--on-bronze)" : M.e}" stroke-width="1.4"/>`;
  s += `<g transform="translate(0 ${n1(sh)}) rotate(${n1(-th)} ${P}) translate(0 ${n1(-4 * st.push)})">${door}</g>`;
  const knuckle = k === "ff" ? fx(279, 222) : fx(294, 226);
  s += linkPath(knuckle, mv(rotP(cupAt[0], cupAt[1] - 4 * st.push, -th, P), th), M);
  // labels
  const p1 = fx(333, 70), p2 = fx(310, 160), p3 = fx(294, 170);
  s += lbl(L, p1[0], p1[1], 232, 70, k === "angled" ? "بدنه زاویه‌دار" : "بدنه کابینت");
  if (k === "ff") { const f1 = fx(330, 226), f2 = fx(279, 200); s += lbl(L, f1[0], f1[1], 430, 190, "قاب جلوی کابینت", "start") + lbl(L, f2[0], f2[1], 200, 150, "لولای یک‌تکه"); }
  else s += lbl(L, p2[0], p2[1], 430, 130, "پایه لولا", "start") + (tip ? lbl(L, p3[0], p3[1], 430, 180, "بازوی لولا", "start") : lbl(L, p3[0], p3[1], 200, 150, "بازوی لولا"));
  if (k === "alu") s += lbl(L, 320, 246, 430, 330, "کاسه در قاب آلومینیومی", "start") + lbl(L, 230, 257, 230, 330, "شیشه", "middle");
  else s += (tip ? lbl(L, 274, 249, 430, 228, "کاسه لولا", "start") : lbl(L, k === "ff" ? 254 : 274, 249, 190, 205, damper ? "کاسه + آرام‌بند" : "کاسه لولا")) + lbl(L, x0 + 50, 266, x0 + 50, 330, "درب", "middle");
  if (tip) s += lbl(L, 175, 210, 100, 110, "TIP-ON");
  return s + statusTxt(16, 26, st.label);
}

/* DRAWERS — side section: carcass, drawer sliding out on its runner */
function drawDrawer(st, o){
  const L = o.labels && atRest(st), dx = 240 * st.p - 6 * st.push, box = o.runner === "box", H = o.h || 96, M = MET("nickel");
  let s = rr(40, 40, 340, 16, ...W) + rr(40, 284, 340, 16, ...W) + rr(40, 56, 12, 228, ...W)
    + `<path d="M380 56 V284" stroke="var(--board-edge)" stroke-width="1" stroke-dasharray="4 5"/>`;
  if (o.extra === "servo") {
    s += rr(56, 264, 70, 18, "var(--metal-lo)", "var(--metal-edge)", 4) + `<circle cx="78" cy="273" r="6" fill="${st.motor ? "var(--bronze)" : "var(--metal)"}" stroke="var(--metal-edge)" stroke-width="1.2"/>`
      + `<path d="M56 274 C 30 274, 30 250, 20 250" stroke="var(--text-muted)" stroke-width="1.5" fill="none"/>`;
  }
  if (o.extra === "tipon") {
    s += rr(56, 214, 36, 18, "var(--metal-lo)", "var(--metal-edge)", 3) + rr(92, 220, 8 + 26 * st.pl - 6 * st.push, 6, "var(--bronze)", "var(--metal-edge)", 2);
  }
  const y = 256, fx0 = 100 + dx, fx1 = 348 + dx;
  if (!box) {
    s += rr(60, 270, 296, 7, M.lo, M.e, 2) + rr(60 + dx / 2, 263, 296, 7, M.f, M.e, 2) + rr(104 + dx, 256, 244, 7, "var(--metal-hi)", M.e, 2);
    s += rr(64, 270, 36, 7, st.damp ? "var(--bronze)" : M.lo, M.e, 2);
    if (o.runner === "basket" || o.runner === "bin") {
      s += rr(fx0, y - 10, fx1 - fx0, 6, "var(--metal)", "var(--metal-edge)", 2);
      if (o.runner === "basket") { s += `<path d="M${n1(fx0)} ${y - 10} V${y - H} H${n1(fx1)} V${y - 10}" stroke="var(--metal-edge)" stroke-width="3" fill="none"/>`; for (let xx = fx0 + 16; xx < fx1 - 6; xx += 16) s += `<path d="M${n1(xx)} ${y - 10} V${y - H * .6}" stroke="var(--metal)" stroke-width="2"/>`; s += `<path d="M${n1(fx0)} ${y - H * .6} H${n1(fx1)}" stroke="var(--metal)" stroke-width="2"/>`; }
      else s += [0, 1].map(i => { const bw = (fx1 - fx0 - 12) / 2, bx = fx0 + 4 + i * (bw + 4); return rr(bx, y - 10 - H, bw, H, i ? "var(--onyx-hi)" : "var(--metal-hi)", "var(--metal-edge)", 6) + rr(bx - 2, y - 14 - H, bw + 4, 8, "var(--onyx)", "var(--onyx-edge)", 3); }).join("");
    } else s += rr(fx0, y - 12, fx1 - fx0, 12, ...W) + rr(fx0, y - 12 - H, fx1 - fx0, H, "var(--board-side2)", "var(--board-edge)");
  } else {
    s += rr(60, 258, 290, 8, M.lo, M.e, 2) + rr(60 + dx / 2, 252, 290, 6, M.f, M.e, 2) + (o.box === "metabox" ? [90, 200, 320].map(x => `<circle cx="${x}" cy="262" r="4" fill="var(--metal)" stroke="${M.e}"/>`).join("") : "");
    s += rr(64, 258, 36, 8, st.damp ? "var(--bronze)" : M.lo, M.e, 2);
    s += rr(fx0, y - 10, fx1 - fx0, 10, ...W);
    const rx = o.box === "tandembox" ? 8 : 2;
    s += rr(fx0, y - H, fx1 - fx0, H, "url(#gSide)", M.e, rx);
    if (o.box === "legrabox") s += `<path d="M${n1(fx0 + 6)} ${y - H + 6} H${n1(fx1 - 6)}" stroke="var(--metal-hi)" stroke-width="2"/>`;
    if (o.box === "merivobox") s += rr(fx0, y - 18, fx1 - fx0, 18, "var(--metal-lo)", M.e, 2);
    if (o.box === "tandembox") s += `<path d="M${n1(fx0 + 8)} ${y - H + 12} H${n1(fx1 - 8)}" stroke="var(--metal-hi)" stroke-width="3" stroke-linecap="round"/>`;
    if (o.box === "metabox") s += rr(fx0, y - H, fx1 - fx0, 6, "var(--metal-hi)", M.e, 2);
  }
  const fTop = y - H - 22;
  s += rr(fx1, fTop, 24, 270 - fTop, ...W);
  if (o.extra === "servo" && st.touch) s += `<circle cx="${n1(fx1 + 12)}" cy="${n1((fTop + 270) / 2)}" r="16" fill="none" stroke="var(--bronze)" stroke-width="2.5"/>`;
  if (o.extra === "tipon" && st.push) s += `<path d="M${n1(fx1 + 60)} ${n1((fTop + 270) / 2)} h-26 m8 -8 l-8 8 8 8" stroke="var(--bronze)" stroke-width="2.5" fill="none"/>`;
  s += lbl(L, 210, 48, 210, 22, "بدنه کابینت (برش)", "middle");
  s += lbl(L, 362, (fTop + 270) / 2, 430, (fTop + 270) / 2, "نمای کشو", "start");
  s += box ? lbl(L, 220, y - H / 2, 430, y - H / 2 - 40, o.sideLabel || "دیواره فلزی کشو", "start") : lbl(L, 220, y - 12 - H / 2, 430, y - H / 2 - 50, o.runner === "basket" ? "سبد فلزی" : o.runner === "bin" ? "سطل‌ها" : "بدنه کشوی چوبی", "start");
  s += lbl(L, 200, box ? 262 : 266, 430, 312, box ? "ریل داخل پروفیل بدنه" : "ریل زیر کشو", "start");
  s += lbl(L, 82, box ? 262 : 273, 60, 322, "آرام‌بند", "middle");
  if (o.extra === "servo") s += lbl(L, 92, 276, 150, 330, "موتور SERVO-DRIVE", "start");
  if (o.extra === "tipon") s += lbl(L, 74, 223, 120, 120, "واحد TIP-ON", "middle");
  return s + statusTxt(16, 26, st.label);
}

/* AVENTOS — side section of a wall cabinet */
function drawLift(st, o){
  const L = o.labels && atRest(st), k = o.kind, T = [430, 226], p = st.p;
  let s = rr(140, 230, 280, 18, ...W) + rr(140, 440, 280, 18, ...W) + rr(140, 248, 12, 192, ...W)
    + `<rect x="152" y="248" width="268" height="192" fill="var(--surface)" opacity=".55"/>`;
  const mech = { hk: [330, 256, 80, 64], hks: [350, 256, 60, 52], hkxs: [372, 256, 38, 42], hki: [330, 256, 80, 64], hf: [300, 256, 110, 74], hs: [320, 256, 90, 64], hl: [320, 256, 90, 64] }[k];
  s += k === "hki" ? rr(mech[0], mech[1], mech[2], mech[3], "none", "var(--metal-edge)", 8, 'stroke-dasharray="5 4"')
                   : rr(mech[0], mech[1], mech[2], mech[3], st.damp ? "var(--bronze)" : "var(--metal)", "var(--metal-edge)", 8);
  const piv = [mech[0] + mech[2] - 14, mech[1] + mech[3] / 2];
  s += `<circle cx="${piv[0]}" cy="${piv[1]}" r="5" fill="var(--cream)" stroke="var(--metal-edge)" stroke-width="1.5"/>`;
  const front = (x1, y1, x2, y2, deg, c) => `<polygon points="${ptsS([[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(q => rotP(q[0], q[1], deg, c)))}" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5" stroke-linejoin="round"/>`;
  let att;
  if (["hk", "hks", "hkxs", "hki"].includes(k)) {
    const A = o.angle, th = A * p;
    const aE = rotP(430, 340, -A, T), mid = rotP(430, 330, -A / 2, T);
    s += `<path d="M430 340 A 114 114 0 0 0 ${n1(aE[0])} ${n1(aE[1])}" stroke="var(--bronze)" stroke-width="1.5" fill="none"/>` + angTxt(mid[0] + 18, mid[1], A);
    s += front(420, 226, 440, 462, -th, T);
    att = rotP(420, 290, -th, T);
  } else if (k === "hf") {
    const a1 = 90 * p, J = rotP(430, 344, -a1, T);
    s += front(420, 226, 440, 344, -a1, T);
    s += front(J[0] - 10, J[1], J[0] + 10, J[1] + 118, a1, J);
    s += `<circle cx="${n1(J[0])}" cy="${n1(J[1])}" r="4" fill="var(--metal)" stroke="var(--metal-edge)"/>`;
    att = rotP(420, 300, -a1, T);
  } else if (k === "hs") {
    const e1 = easeIO(clamp01(p / 0.55)), e2 = easeIO(clamp01((p - 0.55) / 0.45));
    const B = [430 + 24 * Math.sin(Math.PI * e1) * (1 - e2), 462 - 242 * e1];
    s += front(B[0] - 10, B[1] - 236, B[0] + 10, B[1], -90 * e2, B);
    att = rotP(B[0] - 10, B[1] - 196, -90 * e2, B);
  } else {
    const up = 250 * easeIO(p), fw = 14 * Math.sin(Math.PI * p);
    s += front(420 + fw, 226 - up, 440 + fw, 462 - up, 0, T);
    att = [420 + fw, 290 - up];
  }
  s += linkPath(piv, att, MET("nickel"));
  s += lbl(L, 280, 239, 280, 200, "کابینت دیواری (برش)", "middle");
  s += lbl(L, mech[0] + 20, mech[1] + mech[3] / 2, 240, 330, k === "hki" ? "مکانیزم داخل دیواره بدنه" : "مکانیزم بالابر");
  s += lbl(L, 440, 400, 520, 400, k === "hf" ? "درب دوتکه تاشو" : "درب", "start");
  return s + statusTxt(16, -4, st.label);
}

/* ORGA-LINE / AMBIA-LINE — top view of a drawer coming out from under the worktop */
function drawOrg(st, o){
  const tr = 240 * st.p, y0 = 70 + tr, L = o.labels && (st.p === 1 || st.p === 0);
  let s = rr(100, 40, 20, 320, ...W) + rr(480, 40, 20, 320, ...W);
  s += rr(130, y0, 340, 270, "var(--cream)", "var(--metal-edge)", 4) + rr(130, y0, 340, 270, "none", "var(--metal)", 4, 'stroke-width="5"');
  if (o.kind === "orga") {
    s += rr(145, y0 + 15, 185, 145, "var(--surface)", "var(--metal-edge)", 6) + [182, 219, 256, 293].map(x => `<path d="M${x} ${n1(y0 + 22)} V${n1(y0 + 153)}" stroke="var(--metal-edge)" stroke-width="1"/>`).join("");
    s += rr(345, y0 + 15, 110, 105, "var(--surface)", "var(--metal-edge)", 10) + rr(345, y0 + 130, 110, 125, "var(--surface)", "var(--metal-edge)", 10);
    s += `<path d="M138 ${n1(y0 + 172)} H338" stroke="var(--metal)" stroke-width="4"/>`;
    s += [0, 1, 2, 3, 4].map(i => `<ellipse cx="${175 + i * 32}" cy="${n1(y0 + 220)}" rx="13" ry="30" fill="var(--cream)" stroke="var(--board-edge)"/>`).join("");
  } else {
    s += rr(145, y0 + 15, 100, 240, "var(--oak)", "var(--board-edge)", 6) + rr(160, y0 + 30, 70, 210, "none", "var(--board-edge)", 4);
    s += rr(255, y0 + 15, 200, 110, "var(--onyx-hi)", "var(--onyx-edge)", 6) + rr(270, y0 + 30, 170, 80, "none", "var(--onyx-edge)", 4);
    s += rr(255, y0 + 135, 200, 120, "var(--oak)", "var(--board-edge)", 6) + [295, 335, 375, 415].map(x => `<path d="M${x} ${n1(y0 + 145)} V${n1(y0 + 245)}" stroke="var(--board-edge)" stroke-width="1"/>`).join("");
  }
  s += `<rect x="96" y="36" width="408" height="324" rx="4" fill="var(--board)" opacity=".93" stroke="var(--board-edge)" stroke-width="1.5"/>`;
  s += `<text x="300" y="200" font-size="15" fill="var(--text-muted)" text-anchor="middle" ${FONT}>سطح کابینت (نمای از بالا)</text>`;
  s += rr(120, 340 + tr, 360, 22, ...W);
  if (st.p === 1 && L) {
    s += o.kind === "orga"
      ? lbl(true, 238, y0 + 88, 60, y0 + 88, "جاقاشقی") + lbl(true, 420, y0 + 67, 482, y0 + 40, "ظرف قابل شستشو", "start") + lbl(true, 240, y0 + 172, 60, y0 + 172, "تقسیم‌کننده عرضی") + lbl(true, 207, y0 + 220, 60, y0 + 250, "جابشقابی")
      : lbl(true, 195, y0 + 135, 60, y0 + 135, "قاب چوبی") + lbl(true, 420, y0 + 70, 482, y0 + 40, "قاب فلزی", "start") + lbl(true, 420, y0 + 195, 482, y0 + 225, "جاقاشقی چوبی", "start");
  }
  if (st.p === 0 && L) s += lbl(true, 300, 351, 300, 410, "نمای کشو", "middle");
  return s + statusTxt(16, 26, st.label);
}

/* SPACE TOWER — side section of a larder unit with inner pull-outs */
function drawTower(st, o){
  const L = o.labels && (st.p === 1 || st.p === 0), p = st.p;
  let s = rr(120, 40, 280, 18, ...W) + rr(120, 542, 280, 18, ...W) + rr(120, 58, 12, 484, ...W) + `<rect x="132" y="58" width="268" height="484" fill="var(--surface)" opacity=".55"/>`;
  const shelves = [[176, 70], [300, 90], [420, 90], [536, 70]];
  shelves.forEach(([b, h], i) => {
    const q = clamp01((p - i * 0.12) / 0.64), dx = 250 * easeIO(q);
    s += rr(150 + dx, b - 8, 244, 8, ...W) + rr(150 + dx, b - h, 244, h, "url(#gSide)", "var(--metal-edge)", 2) + rr(392 + dx, b - h - 4, 8, h + 4, "var(--metal-hi)", "var(--metal-edge)", 2);
    s += [0, 1, 2].map(j => rr(175 + dx + j * 70, b - h - 34, 40, 34, "var(--cream)", "var(--board-edge)", 6)).join("");
  });
  const op = 1 - 0.8 * clamp01(p * 5);
  s += `<g opacity="${op.toFixed(2)}">${rr(400, 36, 20, 528, ...W)}</g>`;
  if (op < 1) s += `<rect x="400" y="36" width="20" height="528" fill="none" stroke="var(--board-edge)" stroke-dasharray="6 5"/>`;
  s += lbl(L && p === 0, 410, 300, 500, 300, "درب ستونی", "start");
  s += lbl(L && p === 1, 520, 120, 520, 24, "کشوهای داخلی", "middle") + lbl(L && p === 1, 410, 560, 470, 586, "درب باز (برش)", "start");
  return s + statusTxt(16, 26, st.label);
}

/* REVEGO duo — plan view: doors open 90°, then slide back into the side pockets */
function drawRevego(st, o){
  const L = o.labels && (st.p === 1 || st.p === 0), p = st.p;
  const r = easeIO(clamp01(p / 0.5)), sl = easeIO(clamp01((p - 0.5) / 0.5)), th = 90 * r;
  let s = rr(60, 40, 580, 20, ...W) + rr(60, 60, 20, 290, ...W) + rr(620, 60, 20, 290, ...W) + rr(130, 60, 8, 270, ...W) + rr(562, 60, 8, 270, ...W);
  s += rr(150, 70, 400, 70, "var(--surface)", "var(--board-edge)", 4) + `<ellipse cx="250" cy="105" rx="40" ry="22" fill="var(--cream)" stroke="var(--metal-edge)"/>` + rr(380, 80, 140, 50, "var(--cream)", "var(--board-edge)", 4);
  const lp = [80 + 25 * sl, 350 - 290 * sl], rp = [620 - 25 * sl, 350 - 290 * sl];
  const door = (x1, x2, piv, deg) => `<polygon points="${ptsS([[x1, piv[1] - 18], [x2, piv[1] - 18], [x2, piv[1]], [x1, piv[1]]].map(q => rotP(q[0], q[1], deg, piv)))}" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5" stroke-linejoin="round"/>`;
  s += door(lp[0], lp[0] + 270, lp, th) + door(rp[0] - 270, rp[0], rp, -th);
  s += lbl(L && p === 0, 350, 341, 350, 410, "دو درب جمع‌شونده (duo)", "middle");
  s += lbl(L && p === 1, 105, 200, 40, 470, "درب داخل جیب", "start") + lbl(L && p === 1, 250, 105, 300, 230, "فضای پنهان (آشپزخانه، میز کار)", "middle");
  return s + statusTxt(16, 26, st.label);
}

const MECH = {
  hinge: { vb: "0 0 560 500", draw: drawHinge },
  drawer: { vb: "0 0 760 340", draw: drawDrawer },
  lift: { vb: "0 -30 700 540", draw: drawLift },
  org: { vb: "0 0 600 640", draw: drawOrg },
  tower: { vb: "0 0 720 600", draw: drawTower },
  revego: { vb: "0 0 700 660", draw: drawRevego },
};
/* ===== Fantoni drawings: boards, acoustic panels, pods, partitions ===== */
STAGE_SETS.wave = [[2600, "امواج صدا به پنل می‌رسند؛ بازتاب کمتر", "open"], [500, "", "hold1"]];
STAGE_SETS.explode = [[1100, "باز کردن لایه‌های ورق", "open"], [1400, "ساختار لایه‌ها", "hold1"], [900, "", "closeFull"], [500, "", "hold0"]];
STAGE_SETS.walk = [[4200, "", "open"], [900, "", "hold1"], [600, "", "hold0"]];

const OB = [0.62, -0.42];
function box(x, y, w, h, d, front, top, side, edge = "var(--board-edge)", extra = ""){
  const ox = d * OB[0], oy = d * OB[1];
  return `<polygon points="${ptsS([[x, y], [x + ox, y + oy], [x + w + ox, y + oy], [x + w, y]])}" fill="${top}" stroke="${edge}" stroke-width="1.2" stroke-linejoin="round"/>`
    + `<polygon points="${ptsS([[x + w, y], [x + w + ox, y + oy], [x + w + ox, y + h + oy], [x + w, y + h]])}" fill="${side}" stroke="${edge}" stroke-width="1.2" stroke-linejoin="round"/>`
    + `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${front}" stroke="${edge}" stroke-width="1.2" ${extra}/>`;
}
function rng(seed){ let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function chips(x, y, w, h, dense, col){
  const r = rng(7), n = dense ? 90 : 55; let s = "";
  for (let i = 0; i < n; i++) { const cx = x + 4 + r() * (w - 8), cy = y + 3 + r() * (h - 6), a = r() * 180; s += `<rect x="${n1(cx - 5)}" y="${n1(cy - 1.4)}" width="10" height="2.8" rx="1" fill="${col}" transform="rotate(${n1(a)} ${n1(cx)} ${n1(cy)})"/>`; }
  return s;
}
function grain(x, y, w, h, col){ let s = ""; for (let i = 0; i < 7; i++) { const yy = y + 4 + i * (h - 8) / 6; s += `<path d="M${x + 4} ${n1(yy)} q ${w / 4} ${i % 2 ? 4 : -4} ${w / 2} 0 t ${w / 2 - 8} 0" stroke="${col}" stroke-width="1" fill="none" opacity=".7"/>`; } return s; }

/* PANELS — board in oblique view; hover separates the layers */
function drawPanel(st, o){
  const k = o.kind, p = st.p, L = o.labels && (p === 0 || p === 1), X = 90, W = 330, D = 150;
  const core = { "mdf": "var(--board-side)", "mdf-green": "var(--mdf-green)", "mdf-black": "var(--core-black)", "mdf-fire": "var(--board-side)", "mdf-light": "var(--core-light)", "mdf-mill": "var(--board-side)", "mr": "var(--recycled)", "thin": "var(--board-side)", "chip": "var(--board-side)", "chip-green": "var(--board-side)", "chip-hd": "var(--board-side)", "melamine": "var(--board-side)" }[k] || "var(--board-side)";
  let s = "";
  if (k === "cpl") {
    // laminate wraps around a rounded profile
    const cx = 300, cy = 230, R = 70, prog = p;
    s += `<rect x="120" y="${cy - R}" width="${cx - 120}" height="${2 * R}" fill="var(--board-side)" stroke="var(--board-edge)"/><path d="M${cx} ${cy - R} A ${R} ${R} 0 0 1 ${cx} ${cy + R}" fill="var(--board-side)" stroke="var(--board-edge)"/>`;
    const sweep = 180 * prog, a1 = -90 + sweep, end = [cx + (R + 5) * Math.cos(a1 * Math.PI / 180), cy + (R + 5) * Math.sin(a1 * Math.PI / 180)];
    s += `<path d="M120 ${cy - R - 5} H${cx}${sweep > 0.5 ? ` A ${R + 5} ${R + 5} 0 0 1 ${n1(end[0])} ${n1(end[1])}` : ""}" stroke="var(--oak)" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    const tang = [Math.cos((a1 + 90) * Math.PI / 180), Math.sin((a1 + 90) * Math.PI / 180)];
    if (prog < 1) s += `<path d="M${n1(end[0])} ${n1(end[1])} l ${n1(tang[0] * 170)} ${n1(tang[1] * 170)}" stroke="var(--oak)" stroke-width="6" stroke-linecap="round" opacity=".85"/>`;
    else s += `<path d="M${cx} ${cy + R + 5} H120" stroke="var(--oak)" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    s += lbl(L && p === 0, 200, cy - R - 5, 200, 60, "لمینت CPL (۰٫۱۰ تا ۰٫۳۰ میلی‌متر)", "middle") + lbl(L && p === 0, 200, cy + 30, 200, 360, "پروفیل ام‌دی‌اف یا PVC", "middle");
    s += lbl(L && p === 1, cx + R + 5, cy, 470, 360, "روکش کامل روی شعاع کم", "middle");
    return s + statusTxt(16, 26, st.label || (p === 0 ? "" : ""));
  }
  if (k === "thin") {
    const bend = 60 * Math.sin(Math.PI * p);
    s += `<path d="M90 260 Q 270 ${n1(260 - bend * 2)} 450 260 l 60 -40 Q ${n1(330)} ${n1(220 - bend * 2)} 150 220 Z" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.2"/>`;
    s += `<path d="M90 260 Q 270 ${n1(260 - bend * 2)} 450 260 v6 Q 270 ${n1(266 - bend * 2)} 90 266 Z" fill="var(--board-side)" stroke="var(--board-edge)"/>`;
    s += lbl(L, 300, 245 - bend, 300, 130, "ورق نازک ام‌دی‌اف / اچ‌دی‌اف", "middle") + lbl(L, 470, 262, 540, 320, "ضخامت کم", "middle");
    return s + statusTxt(16, 26, p > 0 && p < 1 ? "انعطاف ورق نازک" : "");
  }
  if (k === "mdf-mill") {
    s += box(X, 180, W, 40, D, "var(--board-side)", "var(--board)", "var(--board-side2)");
    const ox = D * OB[0], oy = D * OB[1], len = p;
    [0.25, 0.5, 0.75].forEach((f, i) => {
      const t = clamp01(len * 3 - i);
      if (t > 0) s += `<path d="M${n1(X + 30 + f * 0 + ox * f)} ${n1(180 + oy * f)} l ${n1((W - 60) * t)} 0" stroke="var(--board-edge)" stroke-width="5" stroke-linecap="round"/>`;
      if (t > 0 && t < 1) { const bx = X + 30 + ox * f + (W - 60) * t, by = 180 + oy * f; s += `<rect x="${n1(bx - 6)}" y="${n1(by - 70)}" width="12" height="62" rx="3" fill="var(--metal)" stroke="var(--metal-edge)"/><path d="M${n1(bx - 4)} ${n1(by - 8)} l4 8 4 -8" fill="var(--metal-hi)" stroke="var(--metal-edge)"/>`; }
    });
    s += lbl(L && p === 0, X + 40, 205, 40, 320, "مغز یکنواخت برای فرزکاری", "start") + lbl(L && p === 1, X + 120 + ox * .5, 180 + oy * .5, 420, 80, "شیار فرزکاری‌شده", "start");
    return s + statusTxt(16, 26, p > 0 && p < 1 ? "فرزکاری سطح ورق" : "");
  }
  const sep = 52 * p, tH = k === "melamine" ? 6 : 10;
  const layers = [];
  // bottom surface, core, top surface (draw back-to-front: bottom first)
  const isChip = k.startsWith("chip"), isMr = k === "mr";
  layers.push(box(X, 238 + sep, W, tH, D, isMr ? "var(--board-side2)" : core, k === "mdf-black" ? "var(--core-black)" : "var(--board)", isMr ? "var(--board-side2)" : core));
  let coreTop = 198, coreH = 40;
  layers.push(box(X, coreTop, W, coreH, D, core, core, core) + (isChip ? chips(X, coreTop, W, coreH, k === "chip-hd", "var(--board-edge)") : "") + (isMr ? chips(X, coreTop, W, coreH, false, "var(--board-side)") : ""));
  const top = k === "melamine" ? "var(--oak)" : k === "mdf-black" ? "var(--core-black)" : "var(--board)";
  layers.push(box(X, 188 - sep, W, tH, D, isMr ? "var(--board-side2)" : core, top, isMr ? "var(--board-side2)" : core) + (k === "melamine" ? [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map(f => `<path d="M${n1(X + D * OB[0] * f + 6)} ${n1(188 - sep + D * OB[1] * f)} q ${W / 4} ${f * 10 % 2 > 1 ? 3 : -3} ${W / 2} 0 t ${W / 2 - 12} 0" stroke="var(--board-edge)" stroke-width="1" fill="none" opacity=".6"/>`).join("") : ""));
  s += layers.join("");
  const badge = { "mdf-green": "ضدرطوبت", "mdf-black": "مغز مشکی", "mdf-fire": "ضدحریق", "mdf-light": "سبک", "chip-green": "ضدرطوبت", "chip-hd": "پرچگال" }[k];
  if (badge) s += `<g><rect x="${X + W + 40}" y="300" width="${badge.length * 9 + 24}" height="30" rx="15" fill="var(--bronze)"/><text x="${X + W + 52}" y="320" font-size="14" font-weight="700" fill="var(--on-bronze)" ${FONT}>${badge}</text></g>`;
  if (k === "mdf-fire") s += `<path d="M${X + W + 26} 330 c -10 -12 4 -18 0 -30 c 10 8 14 18 6 30 Z" fill="var(--danger)" opacity=".85"/>`;
  const coreLbl = { mdf: "الیاف چوب فشرده", "mdf-green": "مغز سبز ضدرطوبت", "mdf-black": "مغز مشکی", "mdf-fire": "الیاف چوب ضدحریق", "mdf-light": "الیاف سبک سوزنی‌برگ", mr: "لایه میانی از چوب بازیافتی", chip: "خرده‌چوب ۱۰۰٪ بازیافتی", "chip-green": "خرده‌چوب بازیافتی ضدرطوبت", "chip-hd": "خرده‌چوب پرچگال", melamine: "ورق پایه: ام‌دی‌اف یا نئوپان" }[k];
  s += lbl(L && p === 1, X + 20, coreTop + 20, 40, 330, coreLbl, "start");
  if (k === "melamine") s += lbl(L && p === 1, X + 200, 160 - sep, 300, 40, "کاغذ دکور + رزین ملامین", "middle");
  else if (isMr) s += lbl(L && p === 1, X + 200, 160 - sep, 300, 40, "لایه بیرونی از الیاف نو", "middle");
  else if (k.startsWith("mdf")) s += lbl(L && p === 1, X + 200, 160 - sep, 300, 40, "سطح صاف و متراکم", "middle");
  s += lbl(L && p === 0, X + W / 2, 220, X + W / 2, 330, coreLbl, "middle");
  return s + statusTxt(16, 26, st.label);
}

/* ACOUSTIC — side section: sound from the room hits the panel, little comes back */
function drawAcoustic(st, o){
  const k = o.kind, p = st.p, L = o.labels && atRest(st), WX = 470;
  let s = `<rect x="${WX + 40}" y="40" width="40" height="340" fill="var(--board-side)" stroke="var(--board-edge)"/><path d="M${WX + 50} 40 V380 M${WX + 62} 40 V380" stroke="var(--board-edge)" stroke-width=".6"/>`;
  if (k === "groove") {
    s += `<rect x="${WX}" y="60" width="30" height="300" fill="var(--board)" stroke="var(--board-edge)"/>`;
    for (let y = 72; y < 356; y += 14) s += `<rect x="${WX}" y="${y}" width="12" height="4" fill="var(--board-edge)"/>`;
    s += `<rect x="${WX + 30}" y="60" width="10" height="300" fill="var(--surface)" stroke="var(--board-edge)" stroke-dasharray="3 3"/>`;
  } else if (k === "perforated") {
    s += `<rect x="${WX}" y="60" width="30" height="300" fill="var(--board)" stroke="var(--board-edge)"/>`;
    for (let y = 70; y < 356; y += 10) s += `<rect x="${WX}" y="${y}" width="30" height="2.4" fill="var(--board-edge)"/>`;
    s += `<rect x="${WX + 30}" y="60" width="10" height="300" fill="var(--surface)" stroke="var(--board-edge)" stroke-dasharray="3 3"/>`;
  } else if (k === "modular") {
    [60, 160, 260].forEach((y, i) => { const off = 10 * Math.sin(Math.PI * p) * (i % 2 ? 1 : -1); s += `<rect x="${n1(WX + off)}" y="${y + 2}" width="30" height="96" fill="${i % 2 ? "var(--oak)" : "var(--board)"}" stroke="var(--board-edge)"/>` + [0, 1, 2, 3].map(j => `<rect x="${n1(WX + off)}" y="${y + 14 + j * 22}" width="${8 + ((i + j) % 3) * 6}" height="5" fill="var(--board-edge)"/>`).join(""); });
  } else if (k === "radiant") {
    s += `<rect x="${WX + 30}" y="60" width="10" height="300" fill="var(--surface)" stroke="var(--board-edge)"/>`
      + `<rect x="${WX + 24}" y="60" width="6" height="300" fill="var(--metal-hi)" stroke="var(--metal-edge)"/>`
      + [90, 150, 210, 270, 330].map(y => `<circle cx="${WX + 22}" cy="${y}" r="5" fill="${p > 0 ? "var(--danger)" : "var(--metal)"}" stroke="var(--metal-edge)" opacity=".85"/>`).join("")
      + `<rect x="${WX}" y="60" width="16" height="300" fill="var(--board)" stroke="var(--board-edge)"/>`;
    for (let y = 70; y < 356; y += 12) s += `<rect x="${WX}" y="${y}" width="16" height="3" fill="var(--board-edge)"/>`;
    if (p > 0) [0, 1, 2].forEach(i => { const x = WX - 30 - ((p * 260 + i * 80) % 240); s += `<path d="M${n1(x)} 120 q 6 15 0 30 t 0 30 t 0 30 t 0 30 t 0 30" stroke="var(--danger)" stroke-width="2" fill="none" opacity="${n1(0.6 * (1 - (WX - 30 - x) / 260))}"/>`; });
  }
  // room & sound
  s += `<rect x="30" y="170" width="40" height="80" rx="8" fill="var(--surface)" stroke="var(--board-edge)"/><circle cx="50" cy="196" r="10" fill="none" stroke="var(--board-edge)"/><circle cx="50" cy="228" r="6" fill="none" stroke="var(--board-edge)"/>`;
  if (p > 0) for (let i = 0; i < 4; i++) {
    const t = (p * 3 + i * 0.25) % 1, x = 80 + t * (WX - 90), r = 30 + t * 90;
    s += `<path d="M${n1(x)} ${n1(210 - r)} A ${n1(r)} ${n1(r)} 0 0 1 ${n1(x)} ${n1(210 + r)}" stroke="var(--bronze)" stroke-width="2.5" fill="none" opacity="${n1(1 - t * .3)}"/>`;
    const back = WX - t * 220;
    if (t > .15) s += `<path d="M${n1(back)} ${n1(210 - 40)} A 40 40 0 0 0 ${n1(back)} ${n1(210 + 40)}" stroke="var(--bronze)" stroke-width="1.2" fill="none" opacity="${n1(0.35 * (1 - t))}" stroke-dasharray="4 4"/>`;
  }
  const names = { groove: "تخته ام‌دی‌اف شیاردار", perforated: "پنل سوراخ‌دار", modular: "ماژول‌های ۶۰×۶۰ قابل جابه‌جایی", radiant: "پنل جاذب صوت" };
  s += lbl(L, WX + 6, 110, 360, 70, names[k]);
  s += lbl(L, WX + 60, 60, 600, 24, "دیوار", "middle");
  if (k === "radiant") s += lbl(L, WX + 22, 150, 360, 380, "مسیر سیال گرم یا سرد") + lbl(L, WX + 27, 250, 360, 330, "ورق آلومینیوم") + lbl(L, WX + 35, 300, 560, 412, "عایق", "middle");
  else if (k !== "modular") s += lbl(L, WX + 35, 300, 560, 412, "فضای پشت پنل", "middle");
  s += lbl(L, 50, 250, 50, 300, "منبع صدا", "middle");
  return s + statusTxt(16, 26, p > 0 ? (k === "radiant" ? "جذب صدا و تابش گرما" : st.label) : "");
}

/* PODS — plan view: someone walks in, the glass door closes, noise stays outside */
function drawPod(st, o){
  const mini = o.kind === "mini", p = st.p, L = o.labels && atRest(st);
  const x0 = mini ? 220 : 140, y0 = 90, w = mini ? 200 : 360, h = mini ? 200 : 260, dw = mini ? 70 : 80;
  const doorOpen = p < .45 ? clamp01(p / .15) : 1 - clamp01((p - .45) / .15), inside = p > .6;
  let s = "";
  // outside noise
  [[60, 120], [70, 320], [560, 150], [580, 340]].forEach(([cx, cy], i) => { const r = 14 + ((p * 60 + i * 15) % 40); s += `<circle cx="${cx}" cy="${cy}" r="${n1(r)}" fill="none" stroke="var(--bronze)" stroke-width="1.5" opacity="${n1(0.6 - r / 100)}"/>`; });
  s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${inside ? "var(--glow)" : "var(--cream)"}" stroke="none"/>`;
  // walls: outer cladding + 4akustik lining
  const wall = (x, y, ww, hh) => `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="var(--board)" stroke="var(--board-edge)"/>`;
  s += wall(x0 - 14, y0 - 14, w + 28, 14) + wall(x0 - 14, y0, 14, h) + wall(x0 + w, y0, 14, h);
  s += `<path d="M${x0} ${y0 + 4} H${x0 + w} M${x0 + 4} ${y0} V${y0 + h} M${x0 + w - 4} ${y0} V${y0 + h}" stroke="var(--board-edge)" stroke-width="3" stroke-dasharray="2 4"/>`;
  // front: glass with door
  const gx = x0 + (w - dw) / 2;
  s += `<rect x="${x0 - 14}" y="${y0 + h}" width="${gx - x0 + 14}" height="8" fill="var(--glass)" stroke="var(--glass-edge)"/><rect x="${gx + dw}" y="${y0 + h}" width="${x0 + w + 14 - gx - dw}" height="8" fill="var(--glass)" stroke="var(--glass-edge)"/>`;
  s += `<g transform="rotate(${n1(doorOpen * 80)} ${gx} ${y0 + h + 4})"><rect x="${gx}" y="${y0 + h}" width="${dw}" height="8" fill="var(--glass)" stroke="var(--glass-edge)"/></g>`;
  // furniture
  if (mini) s += `<rect x="${x0 + 30}" y="${y0 + 16}" width="${w - 60}" height="34" rx="4" fill="var(--board-side)" stroke="var(--board-edge)"/>`;
  else s += `<rect x="${x0 + 90}" y="${y0 + 80}" width="${w - 180}" height="90" rx="10" fill="var(--board-side)" stroke="var(--board-edge)"/>` + [[x0 + 120, y0 + 60], [x0 + w - 120, y0 + 60], [x0 + 120, y0 + 190], [x0 + w - 120, y0 + 190]].map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="14" fill="var(--surface)" stroke="var(--board-edge)"/>`).join("");
  // person path
  const tw = clamp01(p / .5), pathPts = [[gx + dw / 2, y0 + h + 90], [gx + dw / 2, y0 + h - 20], mini ? [x0 + w / 2, y0 + 90] : [x0 + 120, y0 + 190]];
  const pp = tw < .6 ? [pathPts[0][0], pathPts[0][1] + (pathPts[1][1] - pathPts[0][1]) * (tw / .6)] : [pathPts[1][0] + (pathPts[2][0] - pathPts[1][0]) * ((tw - .6) / .4), pathPts[1][1] + (pathPts[2][1] - pathPts[1][1]) * ((tw - .6) / .4)];
  if (p > 0) s += `<circle cx="${n1(pp[0])}" cy="${n1(pp[1])}" r="12" fill="var(--bronze)"/><circle cx="${n1(pp[0])}" cy="${n1(pp[1])}" r="5" fill="var(--on-bronze)"/>`;
  // fan & led
  s += `<g transform="rotate(${n1(p * 1440)} ${x0 + w - 30} ${y0 + 30})"><path d="M${x0 + w - 30} ${y0 + 30} l 10 -4 M${x0 + w - 30} ${y0 + 30} l -4 10 M${x0 + w - 30} ${y0 + 30} l -6 -7" stroke="var(--metal-edge)" stroke-width="3" stroke-linecap="round"/></g>`;
  s += lbl(L, x0 - 7, y0 + h / 2 - 20, x0 - 30, y0 + h / 2 - 70, "پوشش بیرونی") + lbl(L, x0 + 4, y0 + h / 2 + 30, x0 - 30, y0 + h / 2 + 60, "پنل 4akustik");
  s += lbl(L, gx + dw / 2, y0 + h + 4, gx + dw / 2, y0 + h + 70, "درب شیشه‌ای", "middle") + lbl(L, x0 + w - 30, y0 + 30, x0 + w - 30, y0 - 50, "تهویه", "middle");
  const label = p === 0 ? "" : p < .5 ? "ورود به اتاقک" : p < .62 ? "بسته شدن درب شیشه‌ای" : "داخل: آرام، با نور و تهویه";
  return s + statusTxt(16, 26, label);
}

/* PARTITIONS — elevation of a glass wall with a door, plus a small plan detail */
function drawPartition(st, o){
  const flush = o.kind === "flush", p = st.p, L = o.labels && atRest(st);
  const top = 50, bot = 330, x0 = 60, x1 = 600, dx0 = 400, dw = 110;
  let s = `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${flush ? 6 : 12}" fill="var(--metal)" stroke="var(--metal-edge)"/>`;
  s += flush ? "" : `<rect x="${x0}" y="${bot - 12}" width="${x1 - x0}" height="12" fill="var(--metal)" stroke="var(--metal-edge)"/>`;
  const glass = (x, w) => `<rect x="${x}" y="${top + (flush ? 6 : 12)}" width="${w}" height="${bot - top - (flush ? 6 : 24)}" fill="var(--glass)" stroke="var(--glass-edge)" opacity=".75"/><path d="M${x + 20} ${top + 60} l 40 -30 M${x + 30} ${top + 90} l 60 -45" stroke="var(--cream)" stroke-width="3" opacity=".6"/>`;
  s += glass(x0, 160) + glass(x0 + 160, dx0 - x0 - 160) + glass(dx0 + dw, x1 - dx0 - dw);
  if (!flush) s += [x0 + 160, dx0, dx0 + dw].map(x => `<rect x="${x - 3}" y="${top + 12}" width="6" height="${bot - top - 24}" fill="var(--metal)" stroke="var(--metal-edge)"/>`).join("");
  // door: swings (projected width shrinks)
  const op = Math.sin(Math.PI * p), wv = dw * Math.cos(op * 1.25);
  s += `<rect x="${n1(dx0)}" y="${top + (flush ? 6 : 12)}" width="${n1(Math.max(4, wv))}" height="${bot - top - (flush ? 6 : 24)}" fill="var(--glass)" stroke="var(--metal-edge)" stroke-width="2"/>`;
  s += `<rect x="${n1(dx0 + Math.max(4, wv) - 14)}" y="${(top + bot) / 2 - 20}" width="5" height="40" rx="2" fill="var(--metal-edge)"/>`;
  // sound waves blocked
  [0, 1, 2].forEach(i => { const t = (p * 3 + i / 3) % 1, x = 220 - t * 160; s += `<path d="M${n1(x)} 140 a 40 40 0 0 0 0 80" stroke="var(--bronze)" stroke-width="2" fill="none" opacity="${p > 0 ? n1(0.8 - t * .6) : 0}"/>`; });
  // plan detail
  const py = 380;
  s += `<rect x="${x0}" y="${py}" width="${x1 - x0}" height="40" fill="var(--surface)" stroke="var(--board-edge)" stroke-dasharray="4 4"/>`;
  if (flush) s += `<rect x="${x0}" y="${py + 8}" width="${x1 - x0}" height="5" fill="var(--glass-edge)"/><rect x="${x0 + 20}" y="${py + 15}" width="${x1 - x0 - 40}" height="7" fill="var(--metal)" stroke="var(--metal-edge)"/><rect x="${x0}" y="${py + 26}" width="${x1 - x0}" height="5" fill="var(--glass-edge)"/>`;
  else s += `<rect x="${x0}" y="${py + 10}" width="${x1 - x0}" height="20" fill="none" stroke="var(--metal-edge)"/><rect x="${x0}" y="${py + 12}" width="${x1 - x0}" height="4" fill="var(--glass-edge)"/><rect x="${x0}" y="${py + 24}" width="${x1 - x0}" height="4" fill="var(--glass-edge)"/>`;
  s += lbl(L, x0 + 80, top + 150, x0 + 80, top + 200, flush ? "شیشه هم‌سطح" : "شیشه", "middle");
  s += lbl(L, x1 - 40, top + 6, x1 - 40, 26, flush ? "پروفیل بالایی نمایان یا توکار" : "پروفیل آلومینیومی", "middle");
  s += lbl(L, dx0 + dw / 2, (top + bot) / 2 + 40, dx0 + dw / 2, bot + 30, flush ? "درب" : "درب Silent (تا ۴۷ دسی‌بل)", "middle");
  s += lbl(L, x0 + 300, py + 20, x0 + 300, py + 62, flush ? "برش: پروفیل ۷ میلی‌متری پشت شیشه" : "برش: شیشه دوجداره", "middle");
  return s + statusTxt(16, 26, p > 0 ? (p < .5 ? "باز شدن درب" : "بسته شدن درب؛ صدا پشت شیشه می‌ماند") : "");
}

Object.assign(MECH, {
  panel: { vb: "0 0 620 400", draw: drawPanel },
  acoustic: { vb: "0 0 640 430", draw: drawAcoustic },
  pod: { vb: "0 0 640 480", draw: drawPod },
  partition: { vb: "0 0 660 460", draw: drawPartition },
});

/* ===== Fantoni (IR) accessories: safe, dish rack, ironing boards, folding chair, ceiling rail, door sensor, touch dimmer ===== */
STAGE_SETS.safeFp = [[600, "بیرون کشیدن کشو؛ پنل دیجیتال نمایان می‌شود", "s1"], [900, "قرار دادن انگشت روی حسگر", "s2"], [500, "اثر انگشت تأیید شد؛ قفل آزاد است", "s3"], [1000, "کشو کامل باز می‌شود", "s4"], [900, "", "s5"], [900, "بستن کشو و قفل خودکار", "s6"], [500, "", "s0"]];
STAGE_SETS.safePin = [[600, "بیرون کشیدن کشو؛ پنل دیجیتال نمایان می‌شود", "s1"], [1100, "وارد کردن رمز روی صفحه کلید لمسی", "s2"], [500, "رمز درست است؛ قفل آزاد است", "s3"], [1000, "کشو کامل باز می‌شود", "s4"], [900, "", "s5"], [900, "بستن کشو و قفل خودکار", "s6"], [500, "", "s0"]];
STAGE_SETS.rack = [[3400, "چیدن ظرف‌ها؛ آب در آبگیر جمع می‌شود", "open"], [900, "", "hold1"], [500, "", "hold0"]];
STAGE_SETS.dim = [[500, "یک لمس: روشن", "t1"], [1600, "نگه داشتن انگشت: کم کردن نور", "t2"], [1200, "نگه داشتن دوباره: زیاد کردن نور", "t3"], [600, "یک لمس: خاموش", "t4"], [600, "", "t0"]];
const _stateAt0 = stateAt;
stateAt = function(set, t){
  if (!["safeFp", "safePin", "dim"].includes(set)) return _stateAt0(set, t);
  const S = STAGE_SETS[set], total = S.reduce((a, s) => a + s[0], 0);
  let x = t % total, i = 0; while (x > S[i][0]) { x -= S[i][0]; i++; }
  return Object.assign({}, REST, { stage: S[i][2], f: Math.min(1, x / S[i][0]), label: S[i][1], p: 0.01 });
};

/* SAFE — oblique view of a desk/wardrobe drawer with the safe box inside */
function drawSafe(st, o){
  const L = o.labels && atRest(st), fp = o.kind === "fp", g = st.stage || "s0", f = st.f || 0;
  const pull = { s0: 0, s1: .28 * easeO(f), s2: .28, s3: .28, s4: .28 + .62 * easeIO(f), s5: .9, s6: .9 * (1 - easeIO(f)) }[g];
  const unlocked = ["s3", "s4", "s5"].includes(g);
  const dx = 0, dy = 120 * pull, X = 140, W = 300, D = 120, H = 70;
  let s = box(70, 300, 22, 40, 230, "var(--oak)", "var(--oak)", "var(--board-side)") + box(488, 300, 22, 40, 230, "var(--oak)", "var(--oak)", "var(--board-side)");
  // drawer slides toward viewer (down-left in oblique)
  const ox = -D * OB[0] * pull * 1.2, oy = -D * OB[1] * pull * 1.2 + dy * .2;
  const bx = X + ox, by = 230 + oy;
  // carcass first; the drawer comes toward the viewer, so it is drawn in front of the carcass,
  // clipped at the carcass front edge so the part still inside stays hidden behind the top
  s += box(70, 180, 440, 50, 230, "var(--oak)", "var(--oak)", "var(--board-side)") + `<rect x="70" y="230" width="56" height="80" fill="var(--oak)" stroke="var(--board-edge)"/><rect x="454" y="230" width="56" height="80" fill="var(--oak)" stroke="var(--board-edge)"/><rect x="126" y="230" width="328" height="80" fill="var(--core-black)" opacity=".55"/>`;
  s += `<clipPath id="safeClip"><rect x="0" y="230" width="620" height="200"/></clipPath><g clip-path="url(#safeClip)">`;
  // the safe body's side face is only visible once the drawer has left the carcass
  s += box(bx, by, W, H, pull > .01 ? D : 0, "var(--onyx)", "var(--onyx-hi)", "var(--onyx)", "var(--onyx-edge)");
  // open top: show interior compartment + panel
  const tx = bx + D * OB[0] * .15, ty = by + D * OB[1] * .15;
  s += `<polygon points="${ptsS([[bx + 10, by - 2], [bx + 10 + D * OB[0] * .9, by - 2 + D * OB[1] * .9], [bx + W - 10 + D * OB[0] * .9, by - 2 + D * OB[1] * .9], [bx + W - 10, by - 2]])}" fill="var(--core-black)" stroke="var(--onyx-edge)"/>`;
  // glass panel (front part of top)
  const pnl = [[bx + 6, by], [bx + 6 + D * OB[0] * .45, by + D * OB[1] * .45], [bx + W * .55 + D * OB[0] * .45, by + D * OB[1] * .45], [bx + W * .55, by]];
  s += `<polygon points="${ptsS(pnl)}" fill="var(--onyx-hi)" stroke="var(--onyx-edge)" opacity=".95"/>`;
  const keys = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) keys.push([bx + 40 + c * 22 + r * 14, by + D * OB[1] * .1 - r * 12 + 14]);
  const lit = g === "s2" && !fp ? Math.floor(f * 6) : -1;
  s += keys.map((k, i) => `<rect x="${n1(k[0])}" y="${n1(k[1] - 8)}" width="14" height="7" rx="2" fill="${i < lit ? "var(--bronze)" : "var(--metal-lo)"}" opacity="${g === "s0" ? .35 : .9}"/>`).join("");
  if (fp) {
    const c = [bx + 175 + D * OB[0] * .2, by + D * OB[1] * .2];
    s += `<ellipse cx="${n1(c[0])}" cy="${n1(c[1])}" rx="16" ry="11" fill="none" stroke="${unlocked ? "var(--success)" : g === "s2" ? "var(--bronze)" : "var(--metal-lo)"}" stroke-width="2"/>` + [4, 8, 12].map(r => `<ellipse cx="${n1(c[0])}" cy="${n1(c[1])}" rx="${r}" ry="${r * .7}" fill="none" stroke="${unlocked ? "var(--success)" : "var(--metal-lo)"}" stroke-width="1"/>`).join("");
    if (g === "s2") s += `<ellipse cx="${n1(c[0] + 4)}" cy="${n1(c[1] - 30 + 24 * easeO(Math.min(1, f * 2)))}" rx="13" ry="18" fill="var(--board-side)" stroke="var(--board-edge)" opacity=".95"/>`;
  }
  s += `<circle cx="${n1(bx + 26)}" cy="${n1(by + D * OB[1] * .1 + 10)}" r="4" fill="${unlocked ? "var(--success)" : g === "s0" ? "var(--metal-lo)" : "var(--danger)"}"/>`;
  // items inside (visible when pulled)
  if (pull > .5) s += [[.62, .4], [.78, .55], [.7, .75]].map(([u, v], i) => `<rect x="${n1(bx + W * u + D * OB[0] * v)}" y="${n1(by + D * OB[1] * v - 12)}" width="${18 + i * 6}" height="12" rx="2" fill="var(--metal)" stroke="var(--metal-edge)"/>`).join("");
  // drawer front (wood, matching the other drawers)
  s += `<rect x="${n1(bx - 14)}" y="${n1(by)}" width="${W + 28}" height="${H + 6}" fill="var(--oak)" stroke="var(--board-edge)"/><rect x="${n1(bx + W / 2 - 30)}" y="${n1(by + 14)}" width="60" height="5" rx="2" fill="var(--board-edge)"/>`;
  s += `</g>`;
  s += lbl(L, 290, 262, 290, 400, "نمای کشو هم‌رنگ بقیه کشوها؛ گاوصندوق پنهان است", "middle");
  s += lbl(L && pull === 0, 300, 196, 300, 120, "میز یا یونیت کمد", "middle");
  return s + statusTxt(16, 26, st.label);
}

/* DISH RACK — front view beside the sink */
function drawRack(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), tall = o.kind === "tall";
  const X = 150, W = tall ? 250 : 320, top = tall ? 120 : 160, bot = 330;
  let s = rr(40, bot + 30, 560, 18, "var(--board)", "var(--board-edge)") + rr(470, bot + 22, 120, 8, "var(--metal)", "var(--metal-edge)", 3);
  s += `<path d="M470 ${bot + 22} q 60 -26 120 0" fill="none" stroke="var(--metal-edge)"/>`;
  // drip tray
  const water = 10 * p;
  s += rr(X - 10, bot + 6, W + 20, 18, "var(--metal-hi)", "var(--metal-edge)", 4) + rr(X - 6, bot + 22 - water, W + 12, water, "var(--glass)", "none", 2);
  // wire frame
  s += `<path d="M${X} ${bot} V${top} M${X + W} ${bot} V${top} M${X} ${top} H${X + W} M${X} ${bot} H${X + W}" stroke="var(--metal-edge)" stroke-width="3" fill="none"/>`;
  for (let x = X + 14; x < X + W - 120; x += 14) s += `<path d="M${x} ${bot} V${bot - 40}" stroke="var(--metal)" stroke-width="2"/>`;
  s += rr(X + W - 100, bot - 70, 80, 70, "none", "var(--metal-edge)", 6, 'stroke-width="2"');
  // plates drop in
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = clamp01(p * (n + 2) - i), y = bot - 50 - (1 - easeO(t)) * 180;
    if (t > 0) s += `<ellipse cx="${X + 24 + i * 22}" cy="${n1(y)}" rx="9" ry="${tall ? 56 : 46}" fill="var(--cream)" stroke="var(--board-edge)" stroke-width="1.5" opacity="${n1(Math.min(1, t * 2))}"/>`;
  }
  const tc = clamp01(p * 3 - 1.6);
  if (tc > 0) s += [0, 1].map(i => `<rect x="${X + W - 90 + i * 34}" y="${n1(bot - 60 - (1 - easeO(tc)) * 120)}" width="26" height="54" rx="6" fill="var(--glass)" stroke="var(--glass-edge)"/>`).join("");
  // drips
  if (p > 0 && p < 1) [0, 1, 2].forEach(i => { const ty = ((p * 5 + i / 3) % 1); s += `<circle cx="${X + 40 + i * 70}" cy="${n1(bot - 10 + ty * 24)}" r="2.5" fill="var(--glass-edge)"/>`; });
  s += lbl(L, X + W / 2, top, X + W / 2, top - 40, "بدنه استیل", "middle") + lbl(L, X + W + 10, bot + 15, X + W + 60, bot - 40, "آبگیر", "start") + lbl(L, 530, bot + 39, 530, bot + 80, "صفحه کابینت", "middle") + lbl(L, 530, bot + 24, 600, bot - 10, "سینک", "middle");
  s += `<text x="${X + W / 2}" y="${bot + 74}" font-size="14" fill="var(--text-muted)" text-anchor="middle" ${FONT}>‫${tall ? "۴۶٫۵ × ۲۷ × ۴۰٫۵ سانتی‌متر" : "۵۶ × ۲۵٫۵ × ۳۱ سانتی‌متر"}‬</text>`;
  return s + statusTxt(16, 26, st.label);
}

/* IRONING BOARDS */
function drawIron(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1);
  let s = "";
  if (o.kind === "stand") {
    // side section of a wardrobe: board slides out on rail then unfolds down to standing height
    const slide = easeIO(clamp01(p / .45)), unfold = easeIO(clamp01((p - .5) / .5));
    s += rr(40, 30, 20, 400, ...W) + rr(40, 430, 560, 14, ...W) + rr(60, 30, 260, 16, ...W) + `<path d="M320 46 V430" stroke="var(--board-edge)" stroke-dasharray="5 5"/>`;
    s += rr(80, 120, 220, 8, "var(--metal-lo)", "var(--metal-edge)", 2);
    const ex = 80 + 230 * slide;
    s += rr(ex, 116, 60, 14, "var(--metal)", "var(--metal-edge)", 3);
    const piv = [ex + 50, 123], ang = 90 - 90 * unfold;
    const end = rotP(piv[0] + 280, piv[1], ang, piv);
    s += `<path d="M${n1(piv[0])} ${n1(piv[1])} L${n1(end[0])} ${n1(end[1])}" stroke="var(--metal-edge)" stroke-width="14" stroke-linecap="round"/><path d="M${n1(piv[0])} ${n1(piv[1] - 4)} L${n1(end[0])} ${n1(end[1] - 4)}" stroke="var(--board-side2)" stroke-width="8" stroke-linecap="round"/>`;
    if (unfold > .9) s += `<path d="M${ex + 70} 123 L${ex + 40} 430 M${ex + 70} 123 L${ex + 120} 430" stroke="var(--metal-edge)" stroke-width="3" opacity="${n1((unfold - .9) * 10)}"/>`;
    if (unfold === 1) s += `<path d="M${ex + 320} 123 v307" stroke="var(--bronze)" stroke-dasharray="4 4"/>` + `<text x="${ex + 328}" y="290" font-size="15" font-weight="700" fill="var(--bronze)" ${FONT}>‫۷۹٫۵ سانتی‌متر‬</text>`;
    s += lbl(L && p === 0, 190, 124, 190, 90, "ریل داخل کمد", "middle") + lbl(L && p === 0, 360, 300, 470, 300, "صفحه تاشده", "start") + lbl(L && p === 1, ex + 200, 116, ex + 200, 80, "صفحه ۹۱٫۵ × ۳۰ با روکش قابل شستشو", "middle") + lbl(L && p === 1, ex + 80, 380, ex - 20, 400, "پایه ضدلغزش") + lbl(L && p === 0, 50, 300, 30, 470, "بدنه کمد", "start");
    return s + statusTxt(16, 26, p === 0 ? "" : p < .48 ? "بیرون کشیدن از کمد روی ریل" : p < 1 ? "باز کردن صفحه" : "آماده اتو کردن، ایستاده");
  }
  // tabletop J416 — top view: slide out, unfold, rotate 180°
  const slide = easeIO(clamp01(p / .35)), unfold = easeIO(clamp01((p - .38) / .27)), rot = easeIO(clamp01((p - .68) / .32));
  s += rr(100, 40, 20, 300, ...W) + rr(380, 40, 20, 300, ...W) + rr(100, 40, 300, 16, ...W) + `<text x="250" y="380" font-size="14" fill="var(--text-muted)" text-anchor="middle" ${FONT}>‫یونیت کمد (نمای از بالا)؛ حداقل ۵۰ × ۴۰‬</text>`;
  s += `<rect x="96" y="336" width="308" height="8" fill="var(--board-edge)"/>`;
  const piv = [250, 200 + 200 * slide];
  s += rr(236, 60, 28, piv[1] - 60, "var(--metal-lo)", "var(--metal-edge)", 3) + `<circle cx="${piv[0]}" cy="${n1(piv[1])}" r="12" fill="var(--metal)" stroke="var(--metal-edge)" stroke-width="2"/>`;
  const len = 120 + 160 * unfold, w = 60;
  const board = [[piv[0] - w / 2, piv[1]], [piv[0] + w / 2, piv[1]], [piv[0] + w / 2, piv[1] - len], [piv[0] - w / 2, piv[1] - len]].map(q => rotP(q[0], q[1], 90 * rot, piv));
  s += `<polygon points="${ptsS(board)}" fill="var(--cream)" stroke="var(--board-edge)" stroke-width="2" stroke-linejoin="round"/>`;
  s += lbl(L && p === 1, board[2][0], board[2][1], 560, 280, "صفحه تاشو باز شده", "start") + lbl(L && p === 1, piv[0], piv[1], 140, piv[1] + 40, "پایه گردان ۱۸۰ درجه") + lbl(L && p === 0, 250, 140, 470, 100, "ریل", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : p < .36 ? "بیرون کشیدن روی ریل" : p < .66 ? "باز کردن صفحه تاشو" : p < 1 ? "چرخش با پایه گردان" : "آماده اتو کردن");
}

/* FOLDING CHAIR — side view: seat folds down from the wall/panel */
function drawChair(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), a = 90 * easeIO(p);
  let s = rr(380, 40, 26, 400, ...W) + rr(60, 440, 520, 14, ...W);
  s += rr(368, 200, 12, 110, "var(--metal)", "var(--metal-edge)", 3);
  const piv = [374, 290];
  const seat = [[piv[0], piv[1] - 8], [piv[0], piv[1] + 8], [piv[0] - 140, piv[1] + 8], [piv[0] - 140, piv[1] - 8]].map(q => rotP(q[0], q[1], -90 + a, piv));
  s += `<polygon points="${ptsS(seat)}" fill="var(--metal-hi)" stroke="var(--metal-edge)" stroke-width="2" stroke-linejoin="round"/>`;
  const legTop = rotP(piv[0] - 120, piv[1], -90 + a, piv), legLen = 150 * clamp01((a - 45) / 45);
  if (legLen > 2) s += `<path d="M${n1(legTop[0])} ${n1(legTop[1])} l 0 ${n1(legLen)}" stroke="var(--metal-edge)" stroke-width="5" stroke-linecap="round"/>`;
  s += lbl(L && p === 0, 374, 160, 300, 120, "صندلی جمع‌شده کنار بدنه") + lbl(L && p === 1, 274, 300, 274, 220, "نشیمن باز؛ عرض ۴۱ سانتی‌متر", "middle") + lbl(L, 393, 380, 470, 380, "بدنه کمد", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "باز کردن صندلی" : "آماده نشستن");
}

/* CEILING RAIL — side section of a wardrobe: hanger rail glides out from the ceiling */
function drawRail(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), dark = o.color === "black";
  const C = dark ? "var(--onyx)" : "var(--metal-hi)", E = dark ? "var(--onyx-edge)" : "var(--metal-edge)";
  const ox = 230 * easeIO(p);
  let s = rr(60, 40, 20, 420, ...W) + rr(60, 40, 340, 18, ...W) + rr(60, 460, 340, 14, ...W) + `<path d="M400 58 V460" stroke="var(--board-edge)" stroke-dasharray="5 5"/>`;
  s += rr(90, 58, 280, 10, "var(--metal-lo)", "var(--metal-edge)", 2) + rr(100 + ox * .6, 68, 280, 8, "var(--metal)", "var(--metal-edge)", 2);
  const hx = 120 + ox;
  s += `<path d="M${hx + 40} 76 V112 M${hx + 220} 76 V112" stroke="${E}" stroke-width="5"/>` + rr(hx, 108, 260, 10, C, E, 4);
  s += `<path d="M${hx} 113 q -12 0 -12 -14 M${hx + 260} 113 q 12 0 12 -14" stroke="${E}" stroke-width="4" fill="none"/>`;
  for (let i = 0; i < 7; i++) {
    const x = hx + 24 + i * 34;
    s += `<path d="M${x} 118 q 0 -6 6 -6 q 6 0 6 6 l 22 22 h-56 Z" fill="none" stroke="var(--text-muted)" stroke-width="1.5"/><path d="M${x - 22} 140 h 56 l -6 ${i % 2 ? 150 : 120} h -44 Z" fill="${["var(--oak)", "var(--glass)", "var(--board-side)", "var(--mdf-green)"][i % 4]}" stroke="var(--board-edge)" opacity=".9"/>`;
  }
  s += rr(90, 380, 280, 80, "var(--surface)", "var(--board-edge)", 4) + `<text x="230" y="425" font-size="13" fill="var(--text-muted)" text-anchor="middle" ${FONT}>‫فضای آزاد پایین رگال‬</text>`;
  s += lbl(L && p === 0, 230, 63, 230, 24, "ریل در وسط سقف کمد", "middle") + lbl(L && p === 1, hx + 130, 113, 560, 170, "رگال؛ تحمل ۷ کیلوگرم", "start") + lbl(L && p === 1, hx + 270, 104, 560, 110, "میله خمیده ضد افتادن", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "کشیدن رگال به بیرون" : "همه لباس‌ها در دید");
}

/* DOOR EYE SENSOR — wardrobe front: door opens, LED strip turns on */
function drawSensor(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), open = Math.sin(Math.PI * p), on = open > .15;
  let s = rr(120, 40, 360, 400, "var(--surface)", "var(--board-edge)") + rr(120, 40, 360, 16, ...W);
  if (on) s += `<polygon points="140,60 460,60 520,420 80,420" fill="var(--glow)" opacity="${n1(.5 + open * .5)}"/>`;
  s += rr(140, 58, 320, 6, on ? "var(--bronze-light)" : "var(--metal)", "var(--metal-edge)", 3);
  s += [0, 1, 2, 3, 4].map(i => `<path d="M${180 + i * 60} 120 q 10 -14 20 0 l 14 14 h-48 Z" fill="none" stroke="var(--text-muted)"/><rect x="${166 + i * 60}" y="134" width="48" height="${120 + (i % 2) * 30}" fill="${["var(--oak)", "var(--glass)", "var(--board-side)"][i % 3]}" stroke="var(--board-edge)" opacity=".85"/>`).join("");
  s += rr(452, 70, 14, 26, on ? "var(--success)" : "var(--onyx)", "var(--onyx-edge)", 3);
  const w = 340 * Math.cos(open * 1.35);
  s += `<rect x="130" y="44" width="${n1(Math.max(10, w))}" height="392" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5"/>`;
  s += lbl(L, 459, 83, 560, 60, "سنسور چشمی ۳٫۶ × ۱٫۳ سانتی‌متر", "start") + lbl(L && p === 0, 300, 240, 300, 470, "درب بسته؛ چراغ خاموش", "middle") + lbl(L && p === 1, 300, 61, 560, 140, "نوار LED", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : on ? "درب باز؛ چراغ روشن شد" : p > .5 ? "درب بسته شد؛ چراغ خاموش" : "باز شدن درب");
}

/* TOUCH DIMMER — under-cabinet light with a flush touch switch */
function drawDimmer(st, o){
  const g = st.stage || "t0", f = st.f || 0, L = o.labels && atRest(st);
  const lvl = { t0: 0, t1: easeO(f), t2: 1 - .75 * f, t3: .25 + .75 * f, t4: 1 - easeO(f) }[g];
  const touching = g !== "t0" && !(g === "t1" && f > .6) && !(g === "t4" && f > .6);
  let s = rr(60, 60, 480, 30, ...W) + rr(60, 90, 480, 120, "var(--surface)", "var(--board-edge)") + rr(60, 90, 480, 14, ...W);
  s += rr(80, 104, 360, 6, lvl > 0 ? "var(--bronze-light)" : "var(--metal)", "var(--metal-edge)", 3);
  if (lvl > 0) s += `<polygon points="80,110 440,110 500,330 20,330" fill="var(--glow)" opacity="${n1(lvl)}"/>`;
  s += rr(20, 330, 560, 18, ...W);
  s += `<circle cx="490" cy="150" r="10" fill="var(--metal-hi)" stroke="var(--metal-edge)" stroke-width="2"/><circle cx="490" cy="150" r="4" fill="${lvl > 0 ? "var(--bronze)" : "var(--metal-lo)"}"/>`;
  if (touching) s += `<ellipse cx="${n1(498)}" cy="${n1(176)}" rx="14" ry="22" fill="var(--board-side)" stroke="var(--board-edge)" transform="rotate(-25 498 176)"/>` + `<circle cx="490" cy="150" r="${n1(14 + 8 * ((f * 3) % 1))}" fill="none" stroke="var(--bronze)" stroke-width="2" opacity="${n1(1 - ((f * 3) % 1))}"/>`;
  s += rr(440, 380, 120, 16, "var(--onyx)", "var(--onyx-edge)", 3) + `<path d="M490 160 C 490 260, 540 300, 540 380" stroke="var(--text-muted)" stroke-width="1.5" fill="none" stroke-dasharray="4 4"/><path d="M440 107 C 400 200, 460 330, 470 380" stroke="var(--text-muted)" stroke-width="1.5" fill="none" stroke-dasharray="4 4"/>`;
  s += `<rect x="60" y="390" width="200" height="10" rx="5" fill="var(--surface)" stroke="var(--board-edge)"/><rect x="60" y="390" width="${n1(200 * lvl)}" height="10" rx="5" fill="var(--bronze)"/><text x="60" y="420" font-size="13" fill="var(--text-muted)" ${FONT}>‫شدت نور: ${fa(Math.round(lvl * 100))}٪‬</text>`;
  s += lbl(L, 490, 150, 560, 240, "کلید لمسی؛ قطر برش ۱۷ میلی‌متر", "start") + lbl(L, 500, 388, 560, 440, "ترانس ۱۲ ولت (جداگانه)", "start") + lbl(L, 260, 107, 260, 40, "چراغ زیر کابینت", "middle");
  return s + statusTxt(16, 26, st.label);
}

Object.assign(MECH, {
  safe: { vb: "0 0 620 430", draw: drawSafe },
  rack: { vb: "0 0 640 440", draw: drawRack },
  iron: { vb: "0 0 760 560", draw: drawIron },
  chair: { vb: "0 0 600 470", draw: drawChair },
  rail: { vb: "0 0 760 490", draw: drawRail },
  sensor: { vb: "0 0 760 490", draw: drawSensor },
  dimmer: { vb: "0 0 760 460", draw: drawDimmer },
});

/* ===== more families: desk/TV lift, sockets & ducts, sliding/folding/building doors, handles, building door hardware, bathroom, aluminium shelves ===== */

/* DESK / TV LIFT — side view: column rises */
function drawDesk(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), up = 110 * easeIO(p), tv = o.kind === "tv";
  let s = rr(40, 440, 620, 14, ...W);
  if (tv) {
    s += rr(200, 320, 300, 120, ...W) + `<text x="350" y="390" font-size="13" fill="var(--text-muted)" text-anchor="middle" ${FONT}>‫کابینت‬</text>`;
    s += `<rect x="335" y="${n1(316 - up * 1.8)}" width="30" height="${n1(10 + up * 1.8)}" fill="var(--metal)" stroke="var(--metal-edge)"/>`;
    s += rr(230, 316 - up * 1.8 - 130, 240, 134, "var(--onyx)", "var(--onyx-edge)", 6) + rr(240, 316 - up * 1.8 - 122, 220, 112, p > .5 ? "var(--glass)" : "var(--onyx-hi)", "none", 3);
    s += `<rect x="226" y="314" width="248" height="8" fill="var(--oak)" stroke="var(--board-edge)"/>`;
    s += lbl(L && p === 1, 350, 240, 560, 200, "تلویزیون بالا آمده", "start") + lbl(L && p === 0, 350, 318, 560, 300, "تلویزیون داخل کابینت پنهان", "start");
    return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "بالا آمدن تلویزیون با جک" : "آماده تماشا");
  }
  const topY = 300 - up;
  [[150], [530]].forEach(([x]) => { s += rr(x - 20, 420, 40, 20, "var(--metal-edge)", "var(--metal-edge)", 3) + rr(x - 14, topY + 16, 28, 420 - topY - 16, "var(--metal)", "var(--metal-edge)", 2) + rr(x - 10, 300, 20, 120, "var(--metal-lo)", "var(--metal-edge)", 2); });
  s += rr(100, topY, 480, 18, "var(--oak)", "var(--board-edge)", 3) + rr(130, topY + 18, 420, 8, "var(--metal-lo)", "var(--metal-edge)", 2);
  s += rr(520, topY - 30, 30, 18, "var(--onyx)", "var(--onyx-edge)", 3) + `<circle cx="${535}" cy="${n1(topY - 21)}" r="3" fill="${p > 0 && p < 1 ? "var(--bronze)" : "var(--metal)"}"/>`;
  s += `<path d="M620 ${n1(topY + 9)} V440" stroke="var(--bronze)" stroke-dasharray="4 4"/><text x="628" y="${n1((topY + 440) / 2)}" font-size="14" font-weight="700" fill="var(--bronze)" ${FONT}>‫${p > .5 ? "ارتفاع ایستاده" : "ارتفاع نشسته"}‬</text>`;
  s += lbl(L, 150, 380, 60, 360, "پایه قابل تنظیم", "start") + lbl(L, 535, topY - 21, 560, topY - 70, "کنترل", "middle");
  return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "تغییر ارتفاع میز" : "میز در ارتفاع جدید");
}

/* SOCKET / DUCT — pop-up socket rising from worktop, or desk grommet opening */
function drawSocket(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), up = 150 * easeIO(p);
  let s = rr(60, 260, 540, 30, "var(--oak)", "var(--board-edge)") + rr(60, 290, 540, 150, "var(--surface)", "var(--board-edge)");
  if (o.kind === "popup") {
    s += `<g><rect x="300" y="${n1(250 - up)}" width="60" height="${n1(up + 60)}" fill="var(--metal-hi)" stroke="var(--metal-edge)" stroke-width="1.5"/>` + [0, 1, 2].map(i => `<circle cx="330" cy="${n1(275 - up + i * 46)}" r="13" fill="var(--cream)" stroke="var(--metal-edge)"/><circle cx="325" cy="${n1(275 - up + i * 46)}" r="2.5" fill="var(--metal-edge)"/><circle cx="335" cy="${n1(275 - up + i * 46)}" r="2.5" fill="var(--metal-edge)"/>`).join("") + `</g>`;
    s += rr(290, 250 - up, 80, 12, "var(--metal)", "var(--metal-edge)", 4);
    s += rr(60, 260, 230, 30, "var(--oak)", "var(--board-edge)") + rr(370, 260, 230, 30, "var(--oak)", "var(--board-edge)");
    s += lbl(L && p === 0, 330, 256, 330, 200, "درپوش هم‌سطح صفحه", "middle") + lbl(L && p === 1, 330, 160, 470, 130, "پریز بیرون آمده", "start");
    return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "فشار و بالا آمدن پریز" : "آماده استفاده");
  }
  const a = 110 * easeIO(p);
  s += rr(270, 256, 120, 8, "var(--metal)", "var(--metal-edge)", 3);
  s += `<g transform="rotate(${n1(-a)} 270 256)">${rr(270, 248, 120, 8, "var(--metal-hi)", "var(--metal-edge)", 3)}</g>`;
  if (p > .3) s += `<path d="M310 300 C 310 220, 250 200, 200 150 M340 300 C 340 220, 380 190, 430 150" stroke="var(--onyx)" stroke-width="5" fill="none" opacity="${n1(Math.min(1, (p - .3) * 3))}"/>`;
  s += lbl(L && p === 0, 330, 260, 330, 200, "قاب داکت روی میز", "middle") + lbl(L && p === 1, 330, 300, 470, 380, "عبور کابل از داکت", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "باز کردن درپوش" : "کابل‌ها مرتب از میز رد می‌شوند");
}

/* SLIDING / FOLDING / BUILDING DOORS — front elevation */
function drawSlide(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), k = o.kind, e = easeIO(p);
  let s = rr(60, 40, 560, 14, "var(--metal)", "var(--metal-edge)", 3);
  s += k === "building" ? rr(40, 40, 20, 420, ...W) + rr(620, 40, 20, 420, ...W) + rr(60, 54, 560, 406, "var(--surface)", "var(--board-edge)")
                        : rr(60, 54, 560, 406, "var(--surface)", "var(--board-edge)") + [0, 1, 2].map(i => `<path d="M${120 + i * 160} 90 q 10 -14 20 0 l 16 16 h-52 Z" fill="none" stroke="var(--text-muted)"/><rect x="${104 + i * 160}" y="106" width="52" height="${150 + (i % 2) * 40}" fill="${["var(--oak)", "var(--glass)", "var(--board-side)"][i]}" stroke="var(--board-edge)" opacity=".85"/>`).join("");
  if (k === "fold") {
    const w = 140 * Math.cos(e * 1.3);
    [[60, 1], [340, -1]].forEach(([x0, d]) => {
      const a = x0 + (d > 0 ? 0 : 280), b = a + d * w, c = b + d * w;
      s += `<polygon points="${a},56 ${n1(b)},${n1(66 - 20 * e)} ${n1(b)},${n1(450 + 20 * e)} ${a},458" fill="var(--board)" stroke="var(--board-edge)"/><polygon points="${n1(b)},${n1(66 - 20 * e)} ${n1(c)},56 ${n1(c)},458 ${n1(b)},${n1(450 + 20 * e)}" fill="var(--board-side2)" stroke="var(--board-edge)"/>`;
    });
    s += lbl(L && p === 0, 340, 47, 340, 24, "ریل بالا", "middle") + lbl(L && p === 1, 90, 250, 30, 490, "درب تاشو جمع‌شده", "start");
    return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "تا شدن درب‌ها روی ریل" : "دهانه کمد باز");
  }
  if (k === "building") {
    const x = 80 + 250 * e;
    s += `<rect x="${n1(x)}" y="56" width="260" height="402" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5"/><rect x="${n1(x + 236)}" y="250" width="6" height="40" rx="2" fill="var(--metal-edge)"/>`;
    s += `<rect x="${n1(x + 20)}" y="44" width="30" height="10" fill="var(--metal-edge)"/><rect x="${n1(x + 210)}" y="44" width="30" height="10" fill="var(--metal-edge)"/>`;
    s += lbl(L && p === 0, 340, 47, 340, 24, "ریل و مکانیزم بالا", "middle") + lbl(L && p === 0, x + 130, 300, x + 130, 490, "درب", "middle");
    return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "حرکت درب روی ریل" : "دهانه باز");
  }
  const x1 = 64 + 270 * e;
  s += `<rect x="${n1(x1)}" y="58" width="282" height="400" fill="var(--board-side2)" stroke="var(--board-edge)" stroke-width="1.5"/>`;
  s += `<rect x="336" y="62" width="280" height="396" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5"/>`;
  s += lbl(L && p === 0, 340, 47, 340, 24, "ریل سقفی", "middle") + lbl(L && p === 0, 200, 300, 200, 490, "درب جلو و عقب روی ریل", "middle");
  return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "حرکت درب روی ریل" : "یک طرف کمد باز");
}

/* HANDLE — a hand-shaped pointer pulls a drawer by its profile handle */
function drawHandle(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), dx = 160 * Math.sin(Math.PI * p);
  let s = rr(80, 60, 420, 360, "var(--surface)", "var(--board-edge)");
  [80, 200, 320].forEach((y, i) => {
    const off = i === 1 ? dx : 0;
    s += `<rect x="${n1(90 - off * .15)}" y="${y + 4}" width="${n1(400 + off * .3)}" height="112" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5"/>`;
    s += rr(90 - off * .15, y + 4, 400 + off * .3, 10, "var(--metal-hi)", "var(--metal-edge)", 2);
  });
  if (p > 0) s += `<g transform="translate(${n1(290)} ${n1(200 - 40 + dx * .1)})"><path d="M0 0 q 10 -20 30 -12 l 40 18 q 12 6 4 16 l -30 10 q -24 6 -40 -8 Z" fill="var(--board-side)" stroke="var(--board-edge)"/></g>`;
  s += lbl(L, 290, 209, 560, 160, "دستگیره پروفیلی بالای درب", "start") + lbl(L, 290, 214, 560, 260, "بدون دستگیره بیرون‌زده", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : "باز کردن با پروفیل دستگیره");
}

/* BUILDING DOOR HARDWARE — plan view: concealed hinge door swings, magnetic latch */
function drawDoor(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), a = 90 * Math.sin(Math.PI * p);
  let s = rr(60, 230, 120, 40, ...W) + rr(480, 230, 120, 40, ...W);
  const piv = [180, 250];
  s += `<g transform="rotate(${n1(-a)} ${piv[0]} ${piv[1]})"><rect x="180" y="240" width="300" height="20" fill="var(--board)" stroke="var(--board-edge)" stroke-width="1.5"/><rect x="186" y="243" width="22" height="14" fill="var(--metal)" stroke="var(--metal-edge)"/><rect x="456" y="243" width="18" height="14" fill="var(--onyx)" stroke="var(--onyx-edge)"/></g>`;
  s += `<path d="M180 250 m 300 0 a 300 300 0 0 0 -300 -300" stroke="var(--board-edge)" stroke-dasharray="5 5" fill="none" opacity=".6"/>`;
  s += rr(474, 243, 8, 14, a < 3 ? "var(--success)" : "var(--onyx)", "var(--onyx-edge)", 2);
  s += lbl(L, 197, 250, 140, 330, "لولای مخفی داخل درب و چهارچوب", "middle") + lbl(L, 470, 250, 520, 330, "قفل مگنتیک", "middle") + lbl(L, 120, 250, 60, 190, "چهارچوب", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : p < .5 ? "باز شدن درب" : p < 1 ? "بسته شدن؛ قفل مگنتیک درب را می‌گیرد" : "");
}

/* BATHROOM — wall-mounted holder/shelf; item set in place */
function drawBath(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), sh = o.kind === "shelf";
  let s = `<rect x="40" y="30" width="560" height="420" fill="var(--surface)"/>` + [0, 1, 2, 3, 4, 5].map(i => `<path d="M40 ${30 + i * 70} H600" stroke="var(--line)"/>`).join("") + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M${40 + i * 70 + (i % 2) * 35} 30 V450" stroke="var(--line)" opacity=".5"/>`).join("");
  const y = 250 - 160 * (1 - easeO(p));
  if (sh) {
    s += rr(180, 210, 280, 12, "var(--metal-hi)", "var(--metal-edge)", 3) + `<path d="M190 222 l 20 30 M450 222 l -20 30" stroke="var(--metal-edge)" stroke-width="4"/>`;
    if (p > 0) s += rr(210, y - 80, 40, 80, "var(--glass)", "var(--glass-edge)", 8) + rr(270, y - 60, 34, 60, "var(--cream)", "var(--board-edge)", 6) + rr(320, y - 70, 50, 70, "var(--mdf-green)", "var(--board-edge)", 10);
    s += lbl(L, 320, 216, 320, 300, "شلف دیواری", "middle");
  } else {
    s += rr(210, 160, 16, 70, "var(--metal-hi)", "var(--metal-edge)", 4) + rr(414, 160, 16, 70, "var(--metal-hi)", "var(--metal-edge)", 4) + rr(220, 200, 200, 10, "var(--metal-hi)", "var(--metal-edge)", 4);
    if (p > 0) s += `<path d="M250 ${n1(y - 50)} h140 v${n1(160)} h-140 Z" fill="var(--oak)" opacity=".9"/><path d="M250 ${n1(y - 40)} h140" stroke="var(--board-edge)"/>`;
    s += lbl(L, 320, 205, 320, 300, "هولدر دیواری", "middle");
  }
  s += lbl(L, 218, 170, 120, 110, "پایه دیواری");
  return s + statusTxt(16, 26, p === 0 ? "" : p < 1 ? "" : "");
}

/* ALUMINIUM SHELF — LED profile shelf lights up / shelving frame */
function drawShelf(st, o){
  const p = st.p, L = o.labels && (p === 0 || p === 1), on = p > .25;
  let s = rr(60, 40, 520, 400, "var(--surface)", "var(--board-edge)");
  if (o.kind === "frame") {
    const n = Math.round(1 + 3 * easeIO(p));
    s += `<path d="M120 60 V430 M520 60 V430" stroke="var(--metal-edge)" stroke-width="6"/>`;
    for (let i = 0; i < Math.max(1, n); i++) s += rr(120, 400 - i * 100, 400, 8, "var(--metal)", "var(--metal-edge)", 2) + `<circle cx="120" cy="${404 - i * 100}" r="6" fill="var(--metal-hi)" stroke="var(--metal-edge)"/><circle cx="520" cy="${404 - i * 100}" r="6" fill="var(--metal-hi)" stroke="var(--metal-edge)"/>`;
    s += lbl(L && p === 1, 120, 304, 40, 260, "کرنر جوینت", "start") + lbl(L, 320, 404, 320, 460, "پروفیل شلف", "middle");
    return s + statusTxt(16, 26, p === 0 ? "" : "سوار کردن طبقه‌ها روی سیستم شلفینگ");
  }
  [140, 260, 380].forEach(y => {
    if (on) s += `<polygon points="80,${y + 8} 560,${y + 8} 580,${y + 100} 60,${y + 100}" fill="var(--glow)" opacity=".85"/>`;
    s += rr(80, y, 480, 10, "var(--glass)", "var(--glass-edge)", 2) + rr(80, y + 8, 480, 6, on ? "var(--bronze-light)" : "var(--metal)", "var(--metal-edge)", 2);
  });
  s += [0, 1, 2, 3].map(i => rr(120 + i * 100, 200, 40, 60, "var(--cream)", "var(--board-edge)", 6)).join("");
  s += lbl(L, 320, 271, 600, 230, "پروفیل آلومینیومی با LED", "start") + lbl(L, 320, 262, 600, 300, "شیشه طبقه", "start");
  return s + statusTxt(16, 26, p === 0 ? "" : on ? "روشن شدن شلف نوری" : "");
}

Object.assign(MECH, {
  desk: { vb: "0 0 760 470", draw: drawDesk },
  socket: { vb: "0 0 660 460", draw: drawSocket },
  slide: { vb: "0 0 680 500", draw: drawSlide },
  handle: { vb: "0 0 760 440", draw: drawHandle },
  door: { vb: "0 0 660 420", draw: drawDoor },
  bath: { vb: "0 0 640 470", draw: drawBath },
  shelf: { vb: "0 0 760 470", draw: drawShelf },
});

const MDEFS = `<defs><linearGradient id="gSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--metal-hi)"/><stop offset="1" stop-color="var(--metal)"/></linearGradient></defs>`;
function drawMech(m, labels = true, override = {}){
  const o = Object.assign({}, m, override, { labels });
  const rest = Object.assign({}, REST, { p: o.rest || 0 });
  return `<svg class="mech" viewBox="${MECH[o.type].vb}" data-m='${JSON.stringify(o)}' role="img" aria-label="${esc(o.aria || "نقشه سازوکار محصول")}؛ با بردن نشانگر روی تصویر، حرکت نمایش داده می‌شود">${MDEFS}<g class="scn">${MECH[o.type].draw(rest, o)}</g></svg>`;
}
function setMech(svg, st){
  const o = JSON.parse(svg.dataset.m);
  svg.querySelector(".scn").innerHTML = MECH[o.type].draw(st, o);
}
const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function bindMotion(host){
  if (!host) return () => {};
  let raf = 0, t0 = 0;
  const svg = () => host.querySelector("svg.mech");
  const stop = () => { if (raf > 0) cancelAnimationFrame(raf); raf = 0; const s = svg(); if (s) { const o = JSON.parse(s.dataset.m); setMech(s, Object.assign({}, REST, { p: o.rest || 0 })); } host.classList.remove("playing"); };
  const start = () => {
    const s = svg(); if (!s || raf) return;
    const o = JSON.parse(s.dataset.m); host.classList.add("playing");
    if (reduceMotion()) { setMech(s, Object.assign({}, REST, { p: 1, label: "باز" })); raf = -1; return; }
    t0 = performance.now();
    const step = now => { const s2 = svg(); if (!s2) return stop(); setMech(s2, stateAt(o.set, now - t0)); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  const touch = () => raf ? stop() : start();
  host.addEventListener("mouseenter", start); host.addEventListener("mouseleave", stop);
  host.addEventListener("focusin", start); host.addEventListener("focusout", stop);
  host.addEventListener("touchstart", touch, { passive: true });
  return () => { if (raf > 0) cancelAnimationFrame(raf); raf = 0; host.removeEventListener("mouseenter", start); host.removeEventListener("mouseleave", stop); host.removeEventListener("focusin", start); host.removeEventListener("focusout", stop); host.removeEventListener("touchstart", touch); host.classList.remove("playing"); };
}

function drawTop(color = "nickel"){
  const [m, me] = metal(color);
  return `<svg viewBox="0 0 480 400" role="img" aria-label="نمای روبه‌رو از لولا گازور با کاسه و پیچ‌های تنظیم">
  <rect x="150" y="166" width="260" height="68" rx="20" fill="${m}" stroke="${me}" stroke-width="1.5"/>
  <rect x="180" y="184" width="200" height="32" rx="12" fill="none" stroke="${me}" stroke-width="1" opacity=".6"/>
  <circle cx="132" cy="200" r="62" fill="${m}" stroke="${me}" stroke-width="1.5"/>
  <circle cx="132" cy="200" r="44" fill="none" stroke="${me}" stroke-width="1" opacity=".55"/>
  <circle cx="132" cy="200" r="14" fill="none" stroke="${me}" stroke-width="1.5"/>
  <circle cx="300" cy="200" r="11" fill="var(--cream)" stroke="${me}" stroke-width="1.5"/><path d="M293 200 H307" stroke="${me}" stroke-width="2"/>
  <circle cx="366" cy="200" r="11" fill="var(--cream)" stroke="${me}" stroke-width="1.5"/><path d="M366 193 V207 M359 200 H373" stroke="${me}" stroke-width="2"/>
  <path d="M132 120 V96 H230" stroke="var(--text-muted)" fill="none"/><circle cx="132" cy="120" r="2.5" fill="var(--bronze)"/>
  <text x="236" y="100" font-size="13" fill="var(--text-muted)" font-family="Vazirmatn,Tahoma,sans-serif">کاسه لولا با آرام‌بند داخلی</text>
  <path d="M333 212 V300 H280" stroke="var(--text-muted)" fill="none"/><circle cx="333" cy="212" r="2.5" fill="var(--bronze)"/>
  <text x="274" y="304" font-size="13" fill="var(--text-muted)" text-anchor="end" font-family="Vazirmatn,Tahoma,sans-serif">پیچ‌های تنظیم</text>
</svg>`;
}
function drawPlaceholder(){
  return `<svg viewBox="0 0 480 400" role="img" aria-label="جای تصویر رسمی محصول">
  <rect x="40" y="40" width="400" height="320" rx="14" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="8 8"/>
  <path d="M190 210 l40-46 34 38 22-24 44 52 H190Z" fill="var(--surface)" stroke="var(--board-edge)"/>
  <circle cx="290" cy="150" r="14" fill="var(--surface)" stroke="var(--board-edge)"/>
  <text x="240" y="282" font-size="16" font-weight="700" text-anchor="middle" fill="var(--text)" font-family="Vazirmatn,Tahoma,sans-serif">تصویر رسمی محصول</text>
  <text x="240" y="308" font-size="13" text-anchor="middle" fill="var(--text-muted)" font-family="Vazirmatn,Tahoma,sans-serif">پس از دریافت فایل مجاز از تأمین‌کننده</text>
</svg>`;
}
const ICONS = {
  panels:'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 16l10-6h18l-10 6z"/><path d="M6 16v8h18v-8M24 24l10-6v-8"/><path d="M6 20h18"/></svg>',
  acoustic:'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M28 6v28M32 6v28"/><path d="M6 14a8 8 0 0 1 0 12M11 10a14 14 0 0 1 0 20M16 6a20 20 0 0 1 0 28"/></svg>',
  "office-spaces":'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="6" width="28" height="28" rx="2"/><path d="M6 34h12M24 34l6-6"/><circle cx="20" cy="18" r="5"/></svg>',
  hinges:'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="20" r="7"/><rect x="18" y="16" width="18" height="8" rx="4"/></svg>',
  "drawer-runners":'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 26h32M8 20h28"/><circle cx="10" cy="26" r="2"/><circle cx="30" cy="26" r="2"/></svg>',
  "drawer-systems":'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 14h28v18H6z"/><path d="M6 14l4-6h28l-4 6M34 14v18l4-6V8"/><path d="M16 22h8"/></svg>',
  "lift-systems":'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 34V14h28v20"/><path d="M6 14 20 4l14 10"/><path d="M14 22l6 6 8-10"/></svg>',
  "motion-technology":'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="8" width="20" height="24" rx="2"/><path d="M30 14c3 2 3 10 0 12M34 10c5 4 5 16 0 20"/></svg>',
  organisation:'<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="9" width="30" height="22" rx="2"/><path d="M15 9v22M25 9v22M5 20h10"/></svg>',
};

const ICON_GEN_SVG = '<svg class="cat-icon" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="7" width="26" height="26" rx="3"/><path d="M7 17h26M17 17v16"/></svg>';
export { drawMech, drawTop, drawPlaceholder, bindMotion, ICONS, ICON_GEN_SVG };
