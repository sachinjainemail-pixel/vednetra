/*
 * GDV ENGINE core. Fixed tables, chart context and the planet level judgements that the
 * Gayatri Devi Vasudev method uses everywhere: natural nature, functional nature from a
 * reference sign, dignity, Kendradhipati Dosha, Badhaka, node proxies and planet condition.
 *
 * Every position is read from the VedNetra core through vednetra_loader.js. Nothing here
 * computes a longitude by hand. Rule codes such as GDV.K1 point to gdv_engine/data/rules.json.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { loadVedicCore } = require("./vednetra_loader");

const DATA = path.join(__dirname, "..", "data");
const readJson = f => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const W = readJson("weights.json");

const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const SIGN_LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
const SEVEN = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
const NINE = SEVEN.concat(["Rahu", "Ketu"]);
const OWN = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10], Rahu: [], Ketu: [] };
const EXALT = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const MOOLA = { Sun: [4, 0, 20], Moon: [1, 4, 30], Mars: [0, 0, 12], Mercury: [5, 16, 20], Jupiter: [8, 0, 10], Venus: [6, 0, 15], Saturn: [10, 0, 20] };
const FRIENDS = {
  Sun: [["Moon", "Mars", "Jupiter"], ["Venus", "Saturn"]],
  Moon: [["Sun", "Mercury"], []],
  Mars: [["Sun", "Moon", "Jupiter"], ["Mercury"]],
  Mercury: [["Sun", "Venus"], ["Moon"]],
  Jupiter: [["Sun", "Moon", "Mars"], ["Mercury", "Venus"]],
  Venus: [["Mercury", "Saturn"], ["Sun", "Moon"]],
  Saturn: [["Mercury", "Venus"], ["Sun", "Moon", "Mars"]]
};
// Graha drishti. The nodes are given only the 7th, since the author treats them as shadows that
// act through the planets they join or the sign lord they sit with (Sanivad Rahu, Kujavad Ketu).
const ASPECTS = { Sun: [7], Moon: [7], Mars: [4, 7, 8], Mercury: [7], Jupiter: [5, 7, 9], Venus: [7], Saturn: [3, 7, 10], Rahu: [7], Ketu: [7] };
const MOVEABLE = [0, 3, 6, 9], FIXED = [1, 4, 7, 10];
const KENDRA = [1, 4, 7, 10], TRIKONA = [1, 5, 9], DUSTHANA = [6, 8, 12], UPACHAYA = [3, 6, 10, 11];
const KD_SEVERITY = { Jupiter: 1, Venus: 0.8, Mercury: 0.6, Moon: 0.4 };
// GDV.K1 Kendradhipati Dosha by Lagna, as listed in Advanced Principles chapter 2.
const KD_TABLE = {
  0: [["Venus", [7]], ["Moon", [4], "waxing"]], 1: [], 2: [["Jupiter", [7, 10]]], 3: [["Venus", [4]]],
  4: [["Venus", [10]]], 5: [["Jupiter", [4, 7]]], 6: [["Moon", [10], "strong"]], 7: [["Venus", [7]]],
  8: [["Mercury", [7, 10], "benefic"]], 9: [["Moon", [7], "waxing"]], 10: [], 11: [["Mercury", [4, 7], "benefic"]]
};
const HI_PLANET = { Sun: "सूर्य", Moon: "चंद्र", Mars: "मंगल", Mercury: "बुध", Jupiter: "गुरु", Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86400000;
const YEAR = 365.2425 * DAY;

const mod12 = x => ((x % 12) + 12) % 12;
const mod360 = x => ((x % 360) + 360) % 360;
const houseFrom = (sign, ref) => mod12(sign - ref) + 1;
const signAt = (ref, h) => mod12(ref + h - 1);
const round2 = x => Math.round(x * 100) / 100;
const sum = a => a.reduce((s, x) => s + x, 0);
const fmtDate = d => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const fmtMonth = d => `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const fmtNum = x => (x < 0 ? "minus " + Math.abs(round2(x)) : "plus " + round2(x));
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const isIn = (x, arr) => arr.indexOf(x) >= 0;

function parseDay(s) {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error("Date must be YYYY-MM-DD, got " + s);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
}
function birthInstant(cfg) {
  const m = String(cfg.date).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error("date must be YYYY-MM-DD");
  const t = String(cfg.time || "12:00").split(":").map(Number);
  const local = Date.UTC(+m[1], +m[2] - 1, +m[3], t[0] || 0, t[1] || 0, t[2] || 0);
  return new Date(local - Number(cfg.tz) * 3600000);
}


// Gulika and Mandi. The Hindu day runs from sunrise to sunrise, so a birth after midnight but before sunrise
// belongs to the night of the previous weekday. Mandi rises at the ghatikas of Prasna Marga, the table
// Dr Raman and the author use, scaled to the real length of the day or night: by day Sunday 26, Monday 22,
// Tuesday 18, Wednesday 14, Thursday 10, Friday 6, Saturday 2; by night Sunday 10, Monday 6, Tuesday 2,
// Wednesday 26, Thursday 22, Friday 18, Saturday 14. Gulika is the start of Saturn's eighth part.
const MANDI_DAY = [26, 22, 18, 14, 10, 6, 2], MANDI_NIGHT = [10, 6, 2, 26, 22, 18, 14];
const WEEK_LORDS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
function gulikaMandi(VC, inst, lat, lon, tz, ayanamsa) {
  const S = VC.sujInternals || {};
  if (!S.sunTimesForDate) return null;
  const local = new Date(inst.getTime() + tz * 3600000);
  const ds = d => d.toISOString().slice(0, 10);
  const shift = n => new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + n));
  const today = S.sunTimesForDate(ds(shift(0)), lat, lon, tz);
  if (!today || !Number.isFinite(today.sunrise) || !Number.isFinite(today.sunset)) return null;
  const mins = local.getUTCHours() * 60 + local.getUTCMinutes() + local.getUTCSeconds() / 60;
  let isDay, startDay, startMin, len, weekday;
  if (mins >= today.sunrise && mins < today.sunset) {
    isDay = true; startDay = 0; startMin = today.sunrise; len = today.sunset - today.sunrise; weekday = shift(0).getUTCDay();
  } else if (mins >= today.sunset) {
    const next = S.sunTimesForDate(ds(shift(1)), lat, lon, tz);
    isDay = false; startDay = 0; startMin = today.sunset; len = next.sunrise + 1440 - today.sunset; weekday = shift(0).getUTCDay();
  } else {
    const prev = S.sunTimesForDate(ds(shift(-1)), lat, lon, tz);
    isDay = false; startDay = -1; startMin = prev.sunset; len = today.sunrise + 1440 - prev.sunset; weekday = shift(-1).getUTCDay();
  }
  const base = shift(startDay).getTime() - tz * 3600000;
  const at = m => {
    const C = VC.buildChart(new Date(base + m * 60000), lat, lon, tz, { ayanamshaKey: ayanamsa });
    return { lon: C.ascendant.lon, sign: C.ascendant.sign };
  };
  const first = isDay ? weekday : (weekday + 4) % 7;
  const part = ((WEEK_LORDS.indexOf("Saturn") - first) % 7 + 7) % 7;
  const gulika = at(startMin + part * len / 8);
  const gh = (isDay ? MANDI_DAY : MANDI_NIGHT)[weekday];
  const mandi = at(startMin + gh * len / 30);
  return { gulika, mandi, isDay, weekday };
}

// ---- context built once per native ---------------------------------------------------------------
function makeContext(cfg) {
  const VC = loadVedicCore(cfg.appDir);
  const inst = birthInstant(cfg);
  const lat = Number(cfg.lat), lon = Number(cfg.lon), tz = Number(cfg.tz);
  // Raman ayanamsa by default, the author's school. Her stated Dasa balances in Clues to Interpreting Charts
  // reproduce with it, for example Chart 3 of the marriage chapter, Venus balance 2 years 4 months 7 days.
  const ayanamsa = String(cfg.ayanamsa || "raman").toLowerCase();
  const C = VC.buildChart(inst, lat, lon, tz, { ayanamshaKey: ayanamsa });
  const P = {};
  C.planets.forEach(p => { P[p.name] = { name: p.name, lon: p.lon, sign: p.sign, deg: p.deg, retro: !!p.retrograde, combust: !!p.combust, nakLord: p.nakLord, nakshatra: p.nakshatra }; });
  const S = VC.sujInternals || {};
  const gin = { timezone: tz, birthInstant: inst, latitude: lat, longitude: lon };
  const gm = gulikaMandi(VC, inst, lat, lon, tz, ayanamsa);
  const gulika = gm ? gm.gulika : null, mandi = gm ? gm.mandi : null, isDay = gm ? gm.isDay : null;
  let shadbala = {};
  try { (S.shadbalaRows(C) || []).forEach(r => { shadbala[r.planet] = r.ratio; }); } catch (e) { shadbala = {}; }
  const asOf = cfg.asOf ? parseDay(cfg.asOf) : new Date();
  const ctx = { cfg, VC, C, P, ayanamsa, inst, lat, lon, tz, lagna: C.ascendant.sign, lagnaLon: C.ascendant.lon, moon: P.Moon.sign,
    elong: mod360(P.Moon.lon - P.Sun.lon), gulika, mandi, isDay, shadbala, asOf, vargaCache: {}, transitCache: new Map() };
  ctx.ageAt = d => (d.getTime() - inst.getTime()) / YEAR;
  ctx.dateAtAge = a => new Date(inst.getTime() + a * YEAR);
  return ctx;
}

// Varga chart as a plain map of signs, with the ascendant. Built by VedNetra.
function varga(ctx, div) {
  if (!div || div === 1) return { div: 1, asc: ctx.lagna, sign: n => ctx.P[n].sign };
  if (ctx.vargaCache[div]) return ctx.vargaCache[div];
  const V = ctx.VC.makeVargaChart(ctx.C, div);
  const m = {};
  V.planets.forEach(p => { m[p.name] = p.sign; });
  const out = { div, asc: V.ascendant.sign, signs: m, sign: n => m[n] };
  ctx.vargaCache[div] = out;
  return out;
}

const occupants = (ctx, s) => NINE.filter(n => ctx.P[n].sign === s);
function aspects(name, fromSign, targetSign) {
  if (fromSign === targetSign) return false;
  return isIn(houseFrom(targetSign, fromSign), ASPECTS[name] || [7]);
}
const aspectingPlanets = (ctx, s) => NINE.filter(n => aspects(n, ctx.P[n].sign, s));

// GDV.N0 natural nature as defined in Advanced Principles chapter 2: Jupiter, Venus, well associated
// Mercury and the waxing Moon are benefics. The author adds that Mercury with the Sun is not afflicted.
function naturalNature(ctx, name) {
  if (name === "Jupiter" || name === "Venus") return 1;
  if (name === "Moon") return ctx.elong < 180 ? 1 : -1;
  if (name === "Mercury") {
    const s = ctx.P.Mercury.sign;
    return ["Mars", "Saturn", "Rahu", "Ketu"].some(n => ctx.P[n].sign === s) ? -1 : 1;
  }
  return -1;
}
const isNaturalBenefic = (ctx, n) => naturalNature(ctx, n) > 0;

function lordships(name, ref) {
  const out = [];
  for (let h = 1; h <= 12; h++) if (SIGN_LORD[signAt(ref, h)] === name) out.push(h);
  return out;
}

// GDV.N1 Sanivad Rahu, Kujavad Ketu. A node alone gives the results of its sign lord, and of Saturn
// for Rahu or Mars for Ketu. Joined by planets it gives their results.
function nodeProxy(ctx, name) {
  const s = ctx.P[name].sign;
  const joined = SEVEN.filter(n => ctx.P[n].sign === s)
    .sort((a, b) => Math.abs(ctx.P[a].lon - ctx.P[name].lon) - Math.abs(ctx.P[b].lon - ctx.P[name].lon));
  if (joined.length) return { proxy: joined[0], via: "joins " + joined.join(" and ") };
  return { proxy: SIGN_LORD[s], via: "sign lord " + SIGN_LORD[s] + ", and acts like " + (name === "Rahu" ? "Saturn" : "Mars") };
}

// Functional nature from a reference sign. Parasara as quoted by the author: the Lagna lord and the trine
// lords are always good, benefic Kendra lords lose their goodness, malefic Kendra lords lose their evil.
// The 3rd, 6th and 11th lords are taken as malefic, the 8th lord as the worst except the Sun and Moon,
// and the 12th lord as the least evil Dusthana lord (GDV.D7, GDV.D8).
function functional(ctx, name, ref) {
  if (name === "Rahu" || name === "Ketu") {
    const px = nodeProxy(ctx, name);
    const f = functional(ctx, px.proxy, ref);
    return { v: round2(0.75 * f.v), tags: ["node reflecting " + px.proxy], houses: [] };
  }
  const hs = lordships(name, ref);
  const tags = [];
  if (isIn(1, hs)) return { v: 1, tags: ["Lagna lord"], houses: hs };
  const kendra = hs.filter(h => isIn(h, [4, 7, 10])), kona = hs.filter(h => isIn(h, [5, 9]));
  if (kendra.length && kona.length) return { v: 1.5, tags: ["Yogakaraka"], houses: hs };
  if (kona.length) {
    const bad = hs.some(h => isIn(h, [3, 6, 8, 11, 12]));
    return { v: bad ? 0.75 : 1, tags: ["trine lord"], houses: hs };
  }
  let v = 0;
  if (hs.some(h => isIn(h, [3, 6, 11]))) { v = Math.min(v, -0.75); tags.push("lord of 3 6 11"); }
  if (isIn(8, hs)) {
    if (name === "Sun" || name === "Moon") tags.push("8th lord exempt as a luminary");
    else { v = Math.min(v, -1); tags.push("8th lord"); }
  }
  if (isIn(12, hs) && v > -0.5) { v = -0.5; tags.push("12th lord"); }
  if (kendra.length && !tags.length) tags.push(isNaturalBenefic(ctx, name) ? "benefic Kendra lord loses goodness" : "malefic Kendra lord loses evil");
  if (isIn(2, hs) && !tags.length) tags.push("2nd lord");
  return { v, tags, houses: hs };
}

function friendship(name, lord) {
  const f = FRIENDS[name];
  if (!f || name === lord) return 0;
  if (isIn(lord, f[0])) return 1;
  if (isIn(lord, f[1])) return -1;
  return 0;
}
// Dignity. The nodes have no exaltation or own sign in the author's reading, they are nomads.
function dignity(name, sign, deg) {
  if (EXALT[name] === undefined) return { label: "node", v: 0 };
  if (EXALT[name] === sign) return { label: "exalted", v: 1 };
  if (mod12(EXALT[name] + 6) === sign) return { label: "debilitated", v: -1 };
  const m = MOOLA[name];
  if (deg !== undefined && m[0] === sign && deg >= m[1] && deg <= m[2]) return { label: "moolatrikona", v: 0.75 };
  if (isIn(sign, OWN[name])) return { label: "own sign", v: 0.5 };
  const r = friendship(name, SIGN_LORD[sign]);
  return r > 0 ? { label: "friendly sign", v: 0.25 } : r < 0 ? { label: "enemy sign", v: -0.25 } : { label: "neutral sign", v: 0 };
}

// Neecha Bhanga, cancellation of debility, as the author applies it in Clues chapter on Raja Yogas: the
// lord of the sign of debility, or the planet exalted there, or the lord of the planet's exaltation sign,
// in a Kendra from the Lagna or from the Moon.
function neechaBhanga(ctx, name) {
  const p = ctx.P[name];
  if (EXALT[name] === undefined || mod12(EXALT[name] + 6) !== p.sign) return null;
  const cands = [SIGN_LORD[p.sign], SIGN_LORD[EXALT[name]]];
  Object.keys(EXALT).forEach(n => { if (EXALT[n] === p.sign) cands.push(n); });
  for (const c of cands) {
    if (c === name || !ctx.P[c]) continue;
    const hl = houseFrom(ctx.P[c].sign, ctx.lagna), hm = houseFrom(ctx.P[c].sign, ctx.moon);
    if (isIn(hl, [1, 4, 7, 10]) || isIn(hm, [1, 4, 7, 10])) return c + " in a Kendra from the " + (isIn(hl, [1, 4, 7, 10]) ? "Lagna" : "Moon");
  }
  return null;
}
// Dignity with the chart in view, so that a debility with Neecha Bhanga is not read as plain weakness.
function dignityIn(ctx, name) {
  const p = ctx.P[name];
  const dg = dignity(name, p.sign, p.deg);
  if (dg.label !== "debilitated") return dg;
  const nb = neechaBhanga(ctx, name);
  return nb ? { label: "debilitated with Neechabhanga, " + nb, v: 0.25 } : dg;
}

// Overall condition of a planet, used to say whether a Dasa lord is well placed or powerful.
function condition(ctx, name) {
  const p = ctx.P[name];
  const dg = dignityIn(ctx, name);
  const h = houseFrom(p.sign, ctx.lagna);
  let v = dg.v;
  const notes = [dg.label];
  if (isIn(h, [1, 4, 5, 7, 9, 10])) { v += 0.5; notes.push(ord(h) + " house, Kendra or trine"); }
  else if (isIn(h, DUSTHANA)) { v -= 0.5; notes.push(ord(h) + " house, Dusthana"); }
  else notes.push(ord(h) + " house");
  if (p.combust && name !== "Sun" && name !== "Moon" && EXALT[name] !== undefined) { v -= 0.5; notes.push("combust"); }
  const sb = ctx.shadbala[name];
  if (sb !== undefined) { v += sb >= 1 ? 0.25 : -0.25; notes.push("Shadbala ratio " + round2(sb)); }
  return { v: round2(v), notes, house: h };
}

// GDV.K1 to GDV.K5 Kendradhipati Dosha. Lagna based, selective, cancelled in a trine or an Upachaya.
function kendradhipati(ctx, name) {
  const rows = KD_TABLE[ctx.lagna] || [];
  const row = rows.find(r => r[0] === name);
  if (!row) return { active: false };
  const cond = row[2];
  if (cond === "waxing" && !(ctx.elong < 180)) return { active: false, reason: "Moon is waning, so no Kendradhipati Dosha" };
  if (cond === "strong" && !(ctx.elong >= 120 && ctx.elong <= 240)) return { active: false, reason: "Moon is not strong, so no Kendradhipati Dosha" };
  if (cond === "benefic" && naturalNature(ctx, "Mercury") < 0) return { active: false, reason: "Mercury is afflicted, so no Kendradhipati Dosha" };
  const h = houseFrom(ctx.P[name].sign, ctx.lagna);
  if (isIn(h, [1, 5, 9, 3, 6, 10, 11])) return { active: false, houses: row[1], reason: name + " in the " + ord(h) + ", a trine or Upachaya, so the Dosha is cancelled" };
  if (name === "Venus" && h === 12) return { active: false, houses: row[1], reason: "Venus in the 12th escapes the Dosha" };
  return { active: true, houses: row[1], severity: KD_SEVERITY[name], house: h,
    reason: name + " owns Kendra " + row[1].map(ord).join(" and ") + " and sits in the " + ord(h) + ", so Kendradhipati Dosha is active" };
}

// GDV.B1 Badhaka by the full Jataka Parijata definition quoted in Advanced Principles chapter 1.
// The 11th, 9th or 7th sign for a moveable, fixed or dual reference sign gives the candidates, its lord
// and its occupants. A candidate is a Badhaka only if it also owns the sign held by Kharesha, the lord of
// the 22nd Drekkana, or the sign held by Mandi. Owning both makes it a full Badhaka.
function badhaka(ctx, refLon, refSign, label) {
  const mode = isIn(refSign, MOVEABLE) ? 11 : isIn(refSign, FIXED) ? 9 : 7;
  const bsign = signAt(refSign, mode);
  const kharaSign = ctx.VC.vargaSign(mod360(refLon + 210), 3);
  const kharesha = SIGN_LORD[kharaSign];
  const kharOcc = ctx.P[kharesha].sign;
  const mandiSign = ctx.mandi ? ctx.mandi.sign : null;
  const cands = [SIGN_LORD[bsign]].concat(occupants(ctx, bsign).filter(n => n !== SIGN_LORD[bsign]));
  const planets = [];
  cands.forEach(c => {
    const viaK = isIn(kharOcc, OWN[c]);
    const viaM = mandiSign !== null && isIn(mandiSign, OWN[c]);
    if (viaK || viaM) planets.push({ name: c, full: viaK && viaM, via: [viaK ? "owns the sign of Kharesha " + kharesha : null, viaM ? "owns the sign of Mandi" : null].filter(Boolean).join(" and ") });
  });
  return { label, mode, bsign, kharaSign, kharesha, kharOcc, mandiSign, candidates: cands, planets };
}

// Sensitive points from the author's Astrological Miscellany. The 22nd Drekkana sign and the 64th
// Navamsa sign, from the Lagna and from the Moon. Benefic transits there bring good events, malefic
// transits bring bad events within about a week (GDV.T8).
function sensitivePoints(ctx) {
  const pts = [];
  [["Lagna", ctx.lagnaLon], ["Moon", ctx.P.Moon.lon]].forEach(([nm, lon]) => {
    pts.push({ name: "22nd Drekkana from " + nm, sign: ctx.VC.vargaSign(mod360(lon + 210), 3) });
    pts.push({ name: "64th Navamsa from " + nm, sign: ctx.VC.vargaSign(mod360(lon + 210), 9) });
  });
  return pts;
}

// Transit positions at one instant, cached by day.
function transitAt(ctx, date) {
  const key = Math.floor(date.getTime() / DAY);
  if (ctx.transitCache.has(key)) return ctx.transitCache.get(key);
  const T = ctx.VC.buildChart(new Date(key * DAY + DAY / 2), ctx.lat, ctx.lon, ctx.tz, { ayanamshaKey: ctx.ayanamsa });
  const out = {};
  T.planets.forEach(p => { out[p.name] = { sign: p.sign, lon: p.lon, retro: !!p.retrograde }; });
  out.jupCombust = Math.abs(((out.Jupiter.lon - out.Sun.lon + 540) % 360) - 180) < 11;
  ctx.transitCache.set(key, out);
  return out;
}

module.exports = { neechaBhanga, dignityIn,
  W, readJson, SIGNS, SIGN_LORD, SEVEN, NINE, OWN, EXALT, ASPECTS, KENDRA, TRIKONA, DUSTHANA, UPACHAYA, MOVEABLE, FIXED,
  HI_PLANET, MONTHS, DAY, YEAR, mod12, mod360, houseFrom, signAt, round2, sum, fmtDate, fmtMonth, fmtNum, ord, isIn, parseDay,
  birthInstant, makeContext, varga, occupants, aspects, aspectingPlanets, naturalNature, isNaturalBenefic, lordships,
  nodeProxy, functional, dignity, condition, kendradhipati, badhaka, sensitivePoints, transitAt
};
