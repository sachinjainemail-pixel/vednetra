#!/usr/bin/env node
/*
 * GDV ENGINE. A predictive engine built on the published method of Gayatri Devi Vasudev, the daughter of
 * Dr B V Raman. Promise first, then the Vimshottari Dasa, then the transit as the trigger.
 *
 * Modes
 *   topic    one question, for example marriage, career, children, health. Promise, Dasa windows, transit
 *            validation, time status against the as of date, and one final answer.
 *   life     past, present and future reading of the whole life, Bhukti by Bhukti, with the themes each
 *            period activates and the transit peak inside it.
 *   present  the running Dasa, Bhukti and Antara with the transits now and the eclipses around now.
 *   all      present, life and, if a topic is given, the topic.
 *
 * Usage
 *   node gdv_engine/tools/gdv.js --file gdv_engine/examples/marriage_case.json
 *   node gdv_engine/tools/gdv.js --file <native.json> --mode life --out report.txt
 *   node gdv_engine/tools/gdv.js --file <native.json> --topic career --json
 * Config fields: name, gender, date YYYY-MM-DD, time HH:MM or HH:MM:SS, tz hours, lat, lon, place,
 *   topic, mode, asOf YYYY-MM-DD, fromISO and toISO to limit the search, options, appDir.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const K = require("./core");
const PR = require("./promise");
const DS = require("./dasa");
const TR = require("./transit");
const { W, SIGNS, SIGN_LORD, HI_PLANET, DAY, YEAR, round2, ord, fmtDate, fmtMonth, fmtNum, signAt, houseFrom, isIn } = K;
const TOPICS = K.readJson("topics.json");
const LIFE_TOPICS = ["marriage", "children", "career", "education", "property", "wealth", "foreign", "spirituality", "health", "loss", "marital_discord", "litigation"];

const statusOf = (ctx, s, e) => (e < ctx.asOf ? "PAST" : s > ctx.asOf ? "FUTURE" : "NOW");
const ageStr = (ctx, d) => Math.floor(ctx.ageAt(d));

// ---- one topic ----------------------------------------------------------------------------------
function runTopic(ctx, topicKey) {
  const topic = TOPICS[topicKey];
  if (!topic) throw new Error("Unknown topic " + topicKey + ". Known topics are " + Object.keys(TOPICS).filter(k => k[0] !== "_").join(", "));
  const promise = PR.assessPromise(ctx, topicKey, topic);
  const longevity = topicKey === "longevity" || topicKey === "health" ? PR.longevityBand(ctx) : null;
  const S = DS.significators(ctx, topicKey, topic);
  const cfg = ctx.cfg;
  let from = ctx.dateAtAge(topic.ages[0]), to = ctx.dateAtAge(topic.ages[1]);
  if (cfg.fromISO) from = K.parseDay(cfg.fromISO);
  if (cfg.toISO) to = K.parseDay(cfg.toISO);
  const eclipses = TR.findEclipses(ctx, new Date(from.getTime() - 200 * DAY), to);
  const delay = delayFactors(ctx, topicKey);
  const rows = DS.periods(ctx, from, to, "AD").map(p => {
    const pair = DS.scorePair(ctx, topicKey, topic, S, p);
    return Object.assign({}, p, { pair, s: new Date(Math.max(p.start, from)), e: new Date(Math.min(p.end, to)) });
  }).filter(r => (r.pair.wMD > 0 || r.pair.wAD > 0) && r.pair.total >= W.dasa.minDasaScore);
  rows.forEach(r => {
    r.tr = TR.scanWindow(ctx, topicKey, topic, r.s, r.e, r.md, r.ad, eclipses);
    let early = 0;
    if (topic.polarity === "positive" && promise.band.indexOf("STRONG") === 0 && !delay.length) early = W.dasa.earlinessBonusPerYear * Math.max(0, topic.ages[1] - ctx.ageAt(r.s));
    if (topic.polarity === "positive" && delay.length) early = -W.dasa.earlinessBonusPerYear * Math.max(0, topic.ages[1] - ctx.ageAt(r.s)) / 2;
    r.early = round2(early);
    r.total = round2(r.pair.total + W.transit.transitFactor * r.tr.score + early);
  });
  const ranked = rows.slice().sort((a, b) => b.total - a.total);
  let best = ranked[0] || null, pds = [];
  if (best) {
    pds = DS.periods(ctx, best.s, best.e, "PD").map(p => {
      const pd = p.pd;
      const w = S[pd] ? S[pd].w : 0;
      const tr = TR.scanWindow(ctx, topicKey, topic, new Date(Math.max(p.start, best.s)), new Date(Math.min(p.end, best.e)), best.md, best.ad, eclipses, 5);
      return { pd, start: p.start, end: p.end, w, tr, total: round2(0.5 * w + tr.score) };
    }).sort((a, b) => b.total - a.total);
  }
  const verdict = decide(ctx, topicKey, topic, promise, best, pds, ranked);
  const option = pickOption(ctx, cfg.options, verdict, promise, topic);
  return { topicKey, topic, promise, longevity, significators: S, delay, eclipses, windows: rows, ranked, best, pds, verdict, option };
}

// Factors that delay an event, the first thing the author looks for in marriage timing.
function delayFactors(ctx, topicKey) {
  const out = [];
  if (topicKey !== "marriage" && topicKey !== "children") return out;
  const h = topicKey === "marriage" ? 7 : 5;
  const s = signAt(ctx.lagna, h), lord = SIGN_LORD[s], kar = topicKey === "marriage" ? "Venus" : "Jupiter";
  const P = ctx.P;
  const sat = sg => P.Saturn.sign === sg || K.aspects("Saturn", P.Saturn.sign, sg);
  if (sat(s)) out.push("Saturn influences the " + ord(h) + " house");
  if (lord !== "Saturn" && sat(P[lord].sign)) out.push("Saturn influences the " + ord(h) + " lord " + lord);
  if (sat(P[kar].sign)) out.push("Saturn influences Karaka " + kar);
  return out;
}

function decide(ctx, topicKey, topic, promise, best, pds, ranked) {
  const adverse = topic.polarity === "adverse";
  // GDV.L1 the author reads longevity only as a broad band and never times death, so neither does the engine
  if (topicKey === "longevity") {
    const lb = PR.longevityBand(ctx);
    return { answer: "Longevity band " + lb.band + ". Following the author, no date of death is given, periods that need care for health are read under the health topic",
      status: "NONE", timeStatus: "not timed by design", peak: null, nextFuture: null };
  }
  if (!best) {
    return { answer: adverse ? "No marked risk window was found in the search range" : "NOT INDICATED in the search range",
      status: "NONE", reason: "no Vimshottari period qualified on the significators" };
  }
  const pdBest = pds[0];
  const peak = best.tr.best.date;
  const status = statusOf(ctx, best.s, best.e);
  let answer;
  if (!adverse && !promise.promised) answer = "DENIED or heavily obstructed. The Rasi chart does not warrant " + topic.event + ", so no Dasa or transit can produce it in full";
  else if (!adverse) answer = (promise.band.indexOf("WEAK") === 0 ? "YES, but delayed or partial. " : "YES. ") + "Most likely in " + best.md + " Dasa " + best.ad + " Bhukti, " + fmtDate(best.s) + " to " + fmtDate(best.e) + (pdBest ? ", sharpest in " + pdBest.pd + " Antara " + fmtDate(pdBest.start) + " to " + fmtDate(pdBest.end) : "") + ", transit peak around " + fmtMonth(peak);
  else answer = promise.band + ". Most sensitive period " + best.md + " Dasa " + best.ad + " Bhukti, " + fmtDate(best.s) + " to " + fmtDate(best.e) + (pdBest ? ", sharpest in " + pdBest.pd + " Antara " + fmtDate(pdBest.start) + " to " + fmtDate(pdBest.end) : "") + ", transit peak around " + fmtMonth(peak);
  const timeStatus = status === "PAST" ? "already happened, before the as of date " + fmtDate(ctx.asOf)
    : status === "NOW" ? "running now, as of " + fmtDate(ctx.asOf) : "due in the future, after " + fmtDate(ctx.asOf);
  const nextFuture = ranked.filter(r => r.s > ctx.asOf).sort((a, b) => b.total - a.total)[0] || null;
  return { answer, status, timeStatus, peak, nextFuture };
}

function pickOption(ctx, options, verdict, promise, topic) {
  if (!Array.isArray(options) || !options.length) return null;
  const opts = options.map(o => (typeof o === "string" ? { label: o } : o));
  if (opts.every(o => o.from && o.to) && verdict.peak) {
    const t = verdict.peak.getTime();
    let best = null, bd = Infinity;
    opts.forEach(o => {
      const a = K.parseDay(o.from).getTime(), b = K.parseDay(o.to).getTime();
      const d = t < a ? a - t : t > b ? t - b : 0;
      if (d < bd) { bd = d; best = o; }
    });
    return { chosen: best.label, why: "the transit peak " + fmtMonth(verdict.peak) + (bd === 0 ? " falls inside it" : " is nearest to it") };
  }
  const yes = opts.find(o => /^(yes|haan|ha)\b/i.test(o.label)), no = opts.find(o => /^(no|nahi)\b/i.test(o.label));
  if (yes && no) {
    const isYes = topic.polarity === "adverse" ? promise.band.indexOf("HIGH") === 0 || promise.band.indexOf("MODERATE") === 0 : promise.promised && verdict.status !== "NONE";
    return { chosen: isYes ? yes.label : no.label, why: "promise " + promise.band + " and timing " + (verdict.status || "none") };
  }
  return { chosen: opts[0].label, why: "options carry no dates, the first option is returned, give from and to dates for a timed choice" };
}

// ---- present ----------------------------------------------------------------------------------
function present(ctx) {
  const now = ctx.asOf;
  const stack = ctx.VC.findDashaStack(ctx.C.vimshottari.timeline, now);
  const T = K.transitAt(ctx, now);
  const P = ctx.P;
  const sm = houseFrom(T.Saturn.sign, ctx.moon), jm = houseFrom(T.Jupiter.sign, ctx.moon);
  const notes = [];
  if (sm === 8) notes.push("Ashtama Sani is running, Saturn 8th from the Moon, a tough transit that shows only adverse and difficult happenings");
  else if (isIn(sm, [12, 1, 2])) notes.push("Sade Sati is running, phase " + ({ 12: "one, Saturn 12th from the Moon", 1: "two, Saturn over the Moon", 2: "three, Saturn 2nd from the Moon" })[sm]);
  else if (sm === 4) notes.push("Ardha Ashtama, Saturn 4th from the Moon");
  else if (isIn(sm, [3, 6, 11])) notes.push("Saturn is " + ord(sm) + " from the Moon, a favourable transit");
  else notes.push("Saturn is " + ord(sm) + " from the Moon");
  notes.push("Jupiter is " + ord(jm) + " from the Moon" + (isIn(jm, [2, 5, 7, 9, 11]) ? ", favourable" : ""));
  if (T.Saturn.sign === P.Saturn.sign) notes.push("Saturn is over natal Saturn, generally a traumatic period");
  if (T.jupCombust) notes.push("Jupiter is combust, avoid starting auspicious work");
  if (houseFrom(T.Moon.sign, ctx.moon) === 8) notes.push("Chandrashtama, the Moon is 8th from the natal Moon, about 3 days of tension");
  const mdRow = stack[0], adRow = stack[1];
  if (adRow) {
    const ads = ctx.VC.subPeriods(mdRow, "AD");
    if (ads[ads.length - 1].lord === adRow.lord) notes.push("Dasa chidra, the last Bhukti of the Dasa, is running. Not a time for big decisions");
  }
  const ecl = TR.findEclipses(ctx, new Date(now.getTime() - 183 * DAY), new Date(now.getTime() + 183 * DAY)).map(e => {
    const h = TR.eclipseHits(ctx, e, mdRow && mdRow.lord, adRow && adRow.lord);
    return { e, h };
  });
  return { stack, T, notes, ecl };
}

// ---- life ---------------------------------------------------------------------------------------
function periodQuality(ctx, md, ad, last) {
  const f = n => K.functional(ctx, n, ctx.lagna).v + 0.5 * K.naturalNature(ctx, n) + 0.5 * K.condition(ctx, n).v;
  let q = f(md) + (md === ad ? 0 : f(ad));
  const notes = [];
  const rel = houseFrom(ctx.P[ad].sign, ctx.P[md].sign);
  if (md !== ad && (rel === 6 || rel === 8)) { q -= 0.75; notes.push("lords 6 and 8 apart"); }
  if (md !== ad && (rel === 2 || rel === 12)) { q -= 0.5; notes.push("lords 2 and 12 apart"); }
  if (last) { q -= 1; notes.push("Dasa chidra"); }
  const bad = K.badhaka(ctx, ctx.lagnaLon, ctx.lagna, "Lagna").planets.map(b => b.name);
  if (isIn(md, bad) || isIn(ad, bad)) { q -= 0.5; notes.push("Badhaka period"); }
  [md, ad].forEach(n => { const kd = K.kendradhipati(ctx, n); if (kd.active) { q -= 0.5 * kd.severity; notes.push(n + " Kendradhipati"); } });
  q = round2(q);
  return { q, label: q >= 1.5 ? "favourable" : q >= 0 ? "mixed" : "difficult", notes };
}

function houseThemes(ctx, n) {
  const P = ctx.P;
  const occ = houseFrom(P[n].sign, ctx.lagna), occM = houseFrom(P[n].sign, ctx.moon);
  const own = K.lordships(n, ctx.lagna);
  const nat = K.naturalNature(ctx, n);
  return { occ, occM, own, nat };
}

function runLife(ctx) {
  const until = new Date(Math.min(ctx.dateAtAge(100).getTime(), ctx.asOf.getTime() + 40 * YEAR));
  const ads = DS.periods(ctx, ctx.inst, until, "AD");
  const eclipses = TR.findEclipses(ctx, new Date(ctx.inst.getTime() - 200 * DAY), until);
  const prep = {};
  LIFE_TOPICS.forEach(k => {
    const topic = TOPICS[k];
    const pr = PR.assessPromise(ctx, k, topic);
    const ok = topic.polarity === "adverse" ? pr.band.indexOf("PROTECTED") < 0 : pr.promised;
    prep[k] = { topic, pr, ok, S: DS.significators(ctx, k, topic) };
  });
  const rows = ads.map(p => {
    const themes = [];
    LIFE_TOPICS.forEach(k => {
      const x = prep[k];
      if (!x.ok) return;
      const a0 = ctx.ageAt(p.start), a1 = ctx.ageAt(p.end);
      if (a1 < x.topic.ages[0] || a0 > x.topic.ages[1]) return;
      const pair = DS.scorePair(ctx, k, x.topic, x.S, p);
      if (pair.total < W.dasa.minDasaScore + 1) return;
      const tr = TR.scanWindow(ctx, k, x.topic, p.start, p.end, p.md, p.ad, eclipses, W.life.stepDays);
      const total = round2(pair.total + tr.score);
      if (total >= W.life.themeThreshold + 2) themes.push({ k, label: x.topic.label, event: x.topic.event, adverse: x.topic.polarity === "adverse", total, peak: tr.best.date });
    });
    themes.sort((a, b) => b.total - a.total);
    return Object.assign({}, p, { quality: periodQuality(ctx, p.md, p.ad, p.last), themes: themes.slice(0, 3), status: statusOf(ctx, p.start, p.end) });
  });
  const mds = ctx.C.vimshottari.timeline.filter(m => m.start < until).map(m => {
    const th = houseThemes(ctx, m.lord);
    return { lord: m.lord, start: m.start, end: m.end, th, fn: K.functional(ctx, m.lord, ctx.lagna), cond: K.condition(ctx, m.lord), kd: K.kendradhipati(ctx, m.lord), status: statusOf(ctx, m.start, m.end) };
  });
  return { rows, mds, prep };
}

// ---- report -------------------------------------------------------------------------------------
const HOUSE_AREAS = ["", "self, body and health", "wealth, family and speech", "co borns, courage and short travel", "mother, home, property and vehicles", "children, intellect and past merit",
  "enemies, disease, debts and service", "spouse, marriage and partnership", "longevity, obstacles and sudden events", "father, fortune and dharma", "career, status and honour", "gains, elder co borns and income", "loss, expense, foreign lands and liberation"];

function chartBlock(ctx, L) {
  const c = ctx.cfg;
  L.push("GDV ENGINE REPORT, method of Gayatri Devi Vasudev");
  L.push("");
  L.push("1 NATIVE AND CHART");
  const clean = x => String(x).replace(/[()!;:\u2014\u201c\u201d\/\u2018\-#*~]/g, " ").replace(/\s+/g, " ").trim();
  const tm = String(c.time).split(":");
  L.push("Native " + clean(c.name || "Native") + ", " + (c.gender || "gender not given") + ", born " + fmtDate(K.parseDay(c.date)) + " at " + tm[0] + "h " + (tm[1] || "00") + "m, zone " + fmtNum(Number(c.tz)) + " hours, " + clean(c.place || "") + " latitude " + c.lat + " longitude " + c.lon);
  L.push("As of date " + fmtDate(ctx.asOf) + ", age " + ageStr(ctx, ctx.asOf) + ". Chart, Navamsa, Vimshottari and transits from the VedNetra core, " + ctx.ayanamsa.charAt(0).toUpperCase() + ctx.ayanamsa.slice(1) + " ayanamsa");
  L.push("Lagna " + SIGNS[ctx.lagna] + " " + round2(ctx.C.ascendant.deg) + " deg. Janma Rasi " + SIGNS[ctx.moon] + ", Moon in " + ctx.P.Moon.nakshatra + ". Moon is " + (ctx.elong < 180 ? "waxing, a benefic" : "waning, a malefic") + " by the author's definition");
  L.push("Planets " + K.NINE.map(n => n + " " + SIGNS[ctx.P[n].sign] + " " + round2(ctx.P[n].deg) + (ctx.P[n].retro && n !== "Rahu" && n !== "Ketu" ? " R" : "") + " H" + houseFrom(ctx.P[n].sign, ctx.lagna)).join(", "));
  const kd = K.SEVEN.map(n => ({ n, k: K.kendradhipati(ctx, n) })).filter(x => x.k.reason);
  L.push("Kendradhipati Dosha GDV.K1 " + (kd.length ? kd.map(x => x.k.reason).join(". ") : "none for this Lagna"));
  [K.badhaka(ctx, ctx.lagnaLon, ctx.lagna, "Lagna"), K.badhaka(ctx, ctx.P.Moon.lon, ctx.moon, "Moon")].forEach(b => {
    L.push("Badhaka from the " + b.label + " GDV.B1 " + ord(b.mode) + " sign " + SIGNS[b.bsign] + ", Kharesha " + b.kharesha + " in " + SIGNS[b.kharOcc] + ", Mandi in " + (b.mandiSign === null ? "unknown" : SIGNS[b.mandiSign]) + ". " +
      (b.planets.length ? b.planets.map(p => p.name + " is a " + (p.full ? "full" : "partial") + " Badhaka, it " + p.via).join(". ") : "No Badhaka, candidates " + b.candidates.join(" and ") + " do not own those signs"));
  });
  L.push("Gulika " + (ctx.gulika ? SIGNS[ctx.gulika.sign] : "unknown") + ", Mandi " + (ctx.mandi ? SIGNS[ctx.mandi.sign] : "unknown") + ", birth by " + (ctx.isDay === null ? "unknown" : ctx.isDay ? "day" : "night"));
  L.push("");
}

function topicBlock(ctx, R, L) {
  const p = R.promise, t = R.topic;
  L.push("2 PROMISE for " + t.label.toUpperCase() + ", " + (t.polarity === "adverse" ? "read as vulnerability" : "is the event in the chart"));
  const bh = (b) => { L.push("  " + ord(b.house) + " from " + b.ref + ", " + SIGNS[b.sign] + ", lord " + b.lord + ", total " + fmtNum(b.total)); b.items.forEach(i => L.push("    " + i.id + " " + i.text + " = " + fmtNum(i.v))); };
  p.fromLagna.forEach(bh); p.fromMoon.forEach(bh);
  p.karakas.forEach(k => { L.push("  Karaka " + k.karaka + ", total " + fmtNum(k.total)); k.items.forEach(i => L.push("    " + i.id + " " + i.text + " = " + fmtNum(i.v))); });
  if (p.varga.div !== 1) { L.push("  Varga D" + p.varga.div + " Lagna " + SIGNS[p.varga.asc] + ", capped total " + fmtNum(p.varga.total)); p.varga.items.forEach(i => L.push("    " + i.id + " " + i.text + " = " + fmtNum(i.v))); }
  if (p.yogas.length) { L.push("  Named combinations from the books"); p.yogas.forEach(i => L.push("    " + i.id + " " + i.text + " = " + fmtNum(i.v))); }
  if (p.catalyst.length) { L.push("  Badhaka catalyst GDV.B2"); p.catalyst.forEach(i => L.push("    " + i.text + " = " + fmtNum(i.v))); }
  L.push("  Scores Lagna " + fmtNum(p.scores.lagna) + ", Moon " + fmtNum(p.scores.moon) + ", Karaka " + fmtNum(p.scores.karaka) + ", combinations " + fmtNum(p.scores.yogas) + ", Rasi total " + fmtNum(p.scores.rasi) + ", varga " + fmtNum(p.scores.varga) + ", FINAL " + fmtNum(p.scores.total) + (p.scores.norm ? ", population mean " + fmtNum(p.scores.norm.mean) + " and spread " + p.scores.norm.sd + ", z " + fmtNum(p.scores.z) : ""));
  L.push("  PROMISE VERDICT " + p.band);
  if (R.longevity) { L.push("  Longevity band GDV.L1, broad only, " + R.longevity.band + ", score " + fmtNum(R.longevity.score)); R.longevity.items.forEach(i => L.push("    " + i.text + " = " + fmtNum(i.v))); }
  L.push("");
  L.push("3 VIMSHOTTARI DASA, the only Dasa system used GDV.V1");
  if (R.delay.length) L.push("  Delay factors read first " + R.delay.join(". "));
  L.push("  Significators " + Object.keys(R.significators).sort((a, b) => R.significators[b].w - R.significators[a].w).map(n => n + " " + R.significators[n].w + " for " + R.significators[n].roles.join(", ")).join(". "));
  const top = R.ranked.slice(0, 6);
  if (!top.length) L.push("  No Dasa and Bhukti pair qualified in the search range");
  top.forEach((r, i) => {
    L.push("  Rank " + (i + 1) + ". " + r.md + " Dasa " + r.ad + " Bhukti, " + fmtDate(r.s) + " to " + fmtDate(r.e) + ", age " + ageStr(ctx, r.s) + ", " + statusOf(ctx, r.s, r.e) + ". Dasa score " + fmtNum(r.pair.total) + ", transit " + fmtNum(r.tr.score) + (r.early ? ", age preference " + fmtNum(r.early) : "") + ", TOTAL " + fmtNum(r.total));
    r.pair.items.forEach(it => L.push("      " + it.id + " " + it.text + " = " + fmtNum(it.v)));
  });
  L.push("");
  L.push("4 TRANSIT TRIGGER, Gochara inside the best window GDV.T1");
  if (R.best) {
    const b = R.best.tr.best;
    L.push("  Peak sample " + fmtDate(b.date) + ", Jupiter in " + SIGNS[b.J] + ", Saturn in " + SIGNS[b.S] + ", Rahu in " + SIGNS[b.R] + ", transit value " + fmtNum(b.v));
    b.hits.forEach(h => L.push("    " + h.id + " " + h.text + " = " + fmtNum(h.v)));
    if (R.pds.length) {
      L.push("  Antara refinement inside " + R.best.md + " Dasa " + R.best.ad + " Bhukti");
      R.pds.slice(0, 4).forEach(d => L.push("    " + d.pd + " Antara " + fmtDate(d.start) + " to " + fmtDate(d.end) + ", significance " + d.w + ", transit " + fmtNum(d.tr.score) + ", total " + fmtNum(d.total)));
    }
  } else L.push("  Not applicable");
  const ecl = R.eclipses.filter(e => e.date > new Date(ctx.asOf.getTime() - 366 * DAY) && e.date < new Date(ctx.asOf.getTime() + 366 * DAY));
  if (ecl.length) L.push("  Eclipses within a year of the as of date, approximate " + ecl.map(e => e.kind + " " + fmtDate(e.date) + " in " + SIGNS[e.kind === "solar" ? e.signs[0] : e.signs[1]]).join(", "));
  L.push("");
  L.push("5 TIME STATUS AND FINAL ANSWER");
  L.push("  " + R.verdict.answer);
  if (R.verdict.timeStatus) L.push("  Time status " + R.verdict.timeStatus);
  if (R.verdict.nextFuture && R.verdict.status === "PAST") L.push("  Next future window " + R.verdict.nextFuture.md + " Dasa " + R.verdict.nextFuture.ad + " Bhukti " + fmtDate(R.verdict.nextFuture.s) + " to " + fmtDate(R.verdict.nextFuture.e));
  if (R.option) L.push("  Option chosen " + R.option.chosen + ", because " + R.option.why);
  L.push("");
}

function presentBlock(ctx, Pz, L) {
  L.push("PRESENT, as of " + fmtDate(ctx.asOf));
  const names = ["Dasa", "Bhukti", "Antara", "Sookshma", "Prana"];
  L.push("  " + Pz.stack.slice(0, 3).map((s, i) => s.lord + " " + names[i] + " " + fmtDate(s.start) + " to " + fmtDate(s.end)).join(", "));
  Pz.stack.slice(0, 2).forEach((s, i) => {
    const th = houseThemes(ctx, s.lord);
    const fn = K.functional(ctx, s.lord, ctx.lagna);
    L.push("  " + names[i] + " lord " + s.lord + " occupies the " + ord(th.occ) + " " + HOUSE_AREAS[th.occ] + ", owns " + (th.own.length ? th.own.map(h => ord(h)).join(" and ") : "no sign") + ", " + (fn.tags.join(" and ") || "neutral") + ", " + K.condition(ctx, s.lord).notes.join(", "));
  });
  L.push("  Transits now, Saturn " + SIGNS[Pz.T.Saturn.sign] + ", Jupiter " + SIGNS[Pz.T.Jupiter.sign] + ", Rahu " + SIGNS[Pz.T.Rahu.sign] + ", Ketu " + SIGNS[Pz.T.Ketu.sign] + ", Mars " + SIGNS[Pz.T.Mars.sign]);
  Pz.notes.forEach(n => L.push("  " + n));
  Pz.ecl.forEach(x => L.push("  " + x.e.kind + " eclipse " + fmtDate(x.e.date) + (x.h.hits.length ? ", falls on the " + x.h.hits.join(" and ") + (x.h.lum ? " in a period of a luminary or node, a serious event is possible before the next eclipse season" : ", an event of consequence is possible within about 6 months") : ", no sensitive point touched")));
  L.push("");
}

function lifeBlock(ctx, Lf, L) {
  L.push("LIFE READING, past, present and future by Vimshottari Dasa GDV.V2");
  L.push("Promise gate for each life area");
  Object.keys(Lf.prep).forEach(k => L.push("  " + Lf.prep[k].topic.label + " " + Lf.prep[k].pr.band + ", score " + fmtNum(Lf.prep[k].pr.scores.total)));
  Lf.mds.forEach(m => {
    L.push("");
    L.push(m.lord.toUpperCase() + " DASA " + fmtDate(m.start) + " to " + fmtDate(m.end) + ", age " + Math.max(0, ageStr(ctx, m.start)) + " to " + ageStr(ctx, m.end) + ", " + m.status);
    L.push("  " + m.lord + " occupies the " + ord(m.th.occ) + " " + HOUSE_AREAS[m.th.occ] + " and the " + ord(m.th.occM) + " from the Moon" +
      (m.th.own.length ? ", owns " + m.th.own.map(h => ord(h) + " " + HOUSE_AREAS[h]).join(" and ") : "") + ". " + (m.fn.tags.join(", ") || "neutral") + ". Condition " + m.cond.notes.join(", ") + (m.kd.active ? ". " + m.kd.reason : ""));
    Lf.rows.filter(r => r.md === m.lord && r.start >= m.start && r.end <= m.end).forEach(r => {
      const th = r.themes.length ? r.themes.map(t => (t.adverse ? "caution " : "") + t.label + " peak " + fmtMonth(t.peak) + " score " + round2(t.total)).join(", ") : "no dominant event theme";
      L.push("  " + r.ad + " Bhukti " + fmtDate(r.start) + " to " + fmtDate(r.end) + ", " + r.status + ", " + r.quality.label + (r.quality.notes.length ? " " + r.quality.notes.join(" and ") : "") + ". " + th);
    });
  });
  L.push("");
}

function hindiLine(ctx, R) {
  if (!R) {
    const Pz = present(ctx);
    const md = Pz.stack[0], ad = Pz.stack[1];
    const q = periodQuality(ctx, md.lord, ad.lord, false);
    return "अभी " + HI_PLANET[md.lord] + " महादशा में " + HI_PLANET[ad.lord] + " अंतर्दशा चल रही है, यह समय " + ({ favourable: "अनुकूल", mixed: "मिश्रित", difficult: "कठिन" })[q.label] + " है क्योंकि दशा स्वामियों का स्वभाव और स्थिति यही दर्शाती है।";
  }
  const t = R.topic, v = R.verdict;
  if (R.topicKey === "longevity") return "आयु का केवल व्यापक अनुमान दिया जाता है, " + R.longevity.band + ", लेखिका की पद्धति के अनुसार मृत्यु का समय नहीं बताया जाता।";
  if (!R.best) return t.hindi + " के लिए खोज अवधि में कोई योग्य दशा नहीं मिली, इसलिए यह घटना अभी नहीं दिखती।";
  const when = HI_PLANET[R.best.md] + " महादशा " + HI_PLANET[R.best.ad] + " अंतर्दशा, " + R.best.s.getUTCFullYear() + " से " + R.best.e.getUTCFullYear();
  if (t.polarity === "adverse") return t.hindi + " के लिए कुंडली में " + (R.promise.band.indexOf("HIGH") === 0 ? "अधिक" : R.promise.band.indexOf("MODERATE") === 0 ? "मध्यम" : "कम") + " संवेदनशीलता है, सबसे संवेदनशील समय " + when + " है।";
  if (!R.promise.promised) return "मूल कुंडली में " + t.hindi + " का वचन नहीं है, इसलिए दशा और गोचर इसे पूरा नहीं दे सकते।";
  const st = v.status === "PAST" ? "यह समय बीत चुका है" : v.status === "NOW" ? "यह समय अभी चल रहा है" : "यह समय आगे आने वाला है";
  return "कुंडली में " + t.hindi + " का वचन है, " + when + " में गोचर के साथ इसका सबसे प्रबल योग बनता है, " + st + "।";
}

function summaryBullets(ctx, R, L) {
  L.push("SUMMARY");
  if (R) {
    L.push("  Promise " + R.promise.band + " from Lagna, Moon, Karaka and D" + (R.topic.varga || 1) + ", final score " + fmtNum(R.promise.scores.total) + (R.promise.scores.z !== null ? ", z " + fmtNum(R.promise.scores.z) + " against the population" : ""));
    if (R.best && R.topicKey !== "longevity") L.push("  Best window " + R.best.md + " Dasa " + R.best.ad + " Bhukti " + fmtDate(R.best.s) + " to " + fmtDate(R.best.e) + ", transit peak " + fmtMonth(R.verdict.peak) + ", " + R.verdict.timeStatus);
    L.push("  Final answer " + R.verdict.answer);
  } else {
    const Pz = present(ctx);
    L.push("  Running " + Pz.stack[0].lord + " Dasa " + Pz.stack[1].lord + " Bhukti until " + fmtDate(Pz.stack[1].end));
    L.push("  Final answer the life reading above lists every Bhukti with its quality and peak themes, past periods can be checked against known events");
  }
  L.push("");
  L.push("हिंदी सार  " + hindiLine(ctx, R));
}

// ---- entry ----------------------------------------------------------------------------------------
function run(cfg) {
  const ctx = K.makeContext(cfg);
  const mode = cfg.mode || (cfg.topic ? "topic" : "life");
  const out = { ctx, mode };
  if (cfg.topic && (mode === "topic" || mode === "all")) out.topic = runTopic(ctx, cfg.topic);
  if (mode === "life" || mode === "all") out.life = runLife(ctx);
  if (mode === "present" || mode === "all" || mode === "life") out.present = present(ctx);
  return out;
}

function reportText(res) {
  const L = [];
  const ctx = res.ctx;
  chartBlock(ctx, L);
  if (res.topic) topicBlock(ctx, res.topic, L);
  if (res.present) presentBlock(ctx, res.present, L);
  if (res.life) lifeBlock(ctx, res.life, L);
  summaryBullets(ctx, res.topic || null, L);
  return L.join("\n");
}

function toJson(res) {
  const ctx = res.ctx;
  const j = { native: ctx.cfg, asOf: ctx.asOf, lagna: SIGNS[ctx.lagna], moon: SIGNS[ctx.moon], mode: res.mode };
  if (res.topic) {
    const R = res.topic;
    j.topic = { key: R.topicKey, promise: { band: R.promise.band, scores: R.promise.scores, promised: R.promise.promised },
      significators: R.significators, delay: R.delay,
      windows: R.ranked.slice(0, 10).map(r => ({ md: r.md, ad: r.ad, start: r.s, end: r.e, status: statusOf(ctx, r.s, r.e), dasa: r.pair.total, transit: r.tr.score, total: r.total, peak: r.tr.best.date })),
      antara: R.pds.slice(0, 5).map(d => ({ pd: d.pd, start: d.start, end: d.end, total: d.total })),
      verdict: R.verdict, option: R.option, hindi: hindiLine(ctx, R) };
  }
  if (res.present) j.present = { stack: res.present.stack.slice(0, 3).map(s => ({ lord: s.lord, start: s.start, end: s.end })), notes: res.present.notes };
  if (res.life) j.life = res.life.rows.map(r => ({ md: r.md, ad: r.ad, start: r.start, end: r.end, status: r.status, quality: r.quality, themes: r.themes.map(t => ({ topic: t.k, score: t.total, peak: t.peak })) }));
  return j;
}

function main() {
  const args = process.argv.slice(2);
  const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  let cfg;
  if (opt("--file")) cfg = JSON.parse(fs.readFileSync(opt("--file"), "utf8"));
  else if (args[0] && args[0].trim().startsWith("{")) cfg = JSON.parse(args[0]);
  else { console.error("Usage: node gdv_engine/tools/gdv.js --file native.json [--topic marriage] [--mode topic|life|present|all] [--asof YYYY-MM-DD] [--json] [--out file]"); process.exit(2); }
  if (opt("--topic")) cfg.topic = opt("--topic");
  if (opt("--mode")) cfg.mode = opt("--mode");
  if (opt("--asof")) cfg.asOf = opt("--asof");
  const res = run(cfg);
  const text = args.indexOf("--json") >= 0 ? JSON.stringify(toJson(res), null, 2) : reportText(res);
  if (opt("--out")) { fs.writeFileSync(opt("--out"), text, "utf8"); console.log("Written " + opt("--out")); }
  else console.log(text);
}

if (require.main === module) main();
module.exports = { run, runTopic, runLife, present, reportText, toJson, TOPICS };
