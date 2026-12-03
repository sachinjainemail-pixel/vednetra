/*
 * GDV ENGINE transit. Gochara is a trigger, never the cause (GDV.T1). Transits cannot supersede natal
 * influences and cannot be read without the Dasa. Rules used:
 *   GDV.T2  Saturn over a varga Lagna or varga Moon afflicts that signification, Jupiter there fixes
 *           good events. Transits are read on the varga chart of the topic.
 *   GDV.T3  transits are transposed on the Navamsa for marriage.
 *   GDV.T4  Saturn from the Moon. Ashtama Sani only adverse, Sade Sati, Ardha Ashtama, 7th not good,
 *           3rd 6th 11th good. Jupiter good from the Moon in 2 5 7 9 11.
 *   GDV.T5  Saturn over natal Saturn is traumatic.
 *   GDV.T6  Mars and Saturn joined or in mutual aspect bring tragedies, worse with Rahu.
 *   GDV.T7  eclipses as transits, on the Janma Rasi, Lagna, natal nodes or luminaries.
 *   GDV.T8  22nd Drekkana and 64th Navamsa signs.
 *   GDV.T9  combust Jupiter suspends auspicious work.
 *   GDV.T10 Saturn over the Rasi or Navamsa sign of the 8th or 12th lord from a house, or their trines,
 *           destroys the house.
 *   GDV.T11 marriage triggers, Jupiter on the 7th lord or Venus, Mars on Venus, the nodes across the 7th.
 *   GDV.T12 Jupiter aspecting the afflicting period lords brings recovery.
 */
"use strict";
const K = require("./core");
const { W, SIGN_LORD, DAY, signAt, houseFrom, round2, ord, isIn, mod360 } = K;
const TW = W.transit;

const inf = (planet, from, target) => from === target || K.aspects(planet, from, target);

// ---- eclipses, found from the lunations of the VedNetra ephemeris ---------------------------------
// Approximate. A new Moon within 16.5 degrees of a node is taken as a solar eclipse and a full Moon
// within 12 degrees of a node as a lunar eclipse.
const SYNODIC = 29.530588853;
const EPOCH_NEW = Date.UTC(2000, 0, 6, 18, 14);
function findEclipses(ctx, from, to) {
  const key = from.getTime() + ":" + to.getTime();
  ctx.eclipseCache = ctx.eclipseCache || {};
  if (ctx.eclipseCache[key]) return ctx.eclipseCache[key];
  const out = [];
  const n0 = Math.floor((from.getTime() - EPOCH_NEW) / (SYNODIC * DAY)) - 1;
  const n1 = Math.ceil((to.getTime() - EPOCH_NEW) / (SYNODIC * DAY)) + 1;
  for (let n = n0; n <= n1; n++) {
    [0, 0.5].forEach(frac => {
      const approx = EPOCH_NEW + (n + frac) * SYNODIC * DAY;
      let best = null;
      for (let d = -1; d <= 1; d++) {
        const t = new Date(approx + d * DAY);
        const T = K.transitAt(ctx, t);
        const e = mod360(T.Moon.lon - T.Sun.lon);
        const err = frac === 0 ? Math.min(e, 360 - e) : Math.abs(e - 180);
        if (!best || err < best.err) best = { t, T, err };
      }
      if (best.t < from || best.t > to) return;
      const T = best.T;
      const ref = frac === 0 ? T.Sun.lon : T.Moon.lon;
      const dn = Math.min(Math.abs(((ref - T.Rahu.lon + 540) % 360) - 180), Math.abs(((ref - T.Ketu.lon + 540) % 360) - 180));
      const limit = frac === 0 ? 16.5 : 12;
      if (dn <= limit) out.push({ date: best.t, kind: frac === 0 ? "solar" : "lunar", signs: [T.Sun.sign, T.Moon.sign], nodeSep: round2(dn) });
    });
  }
  ctx.eclipseCache[key] = out;
  return out;
}

function eclipseHits(ctx, ecl, md, ad) {
  const P = ctx.P;
  const pts = [
    { name: "Janma Rasi", sign: ctx.moon }, { name: "Lagna", sign: ctx.lagna },
    { name: "natal Rahu Ketu axis", sign: P.Rahu.sign }, { name: "natal Rahu Ketu axis", sign: P.Ketu.sign },
    { name: "natal Sun", sign: P.Sun.sign }, { name: "natal Moon", sign: P.Moon.sign }
  ];
  const hits = pts.filter(p => isIn(p.sign, ecl.signs)).map(p => p.name).filter((x, i, a) => a.indexOf(x) === i);
  const lum = [md, ad].filter(Boolean).some(n => isIn(n, ["Sun", "Moon", "Rahu", "Ketu"]));
  return { hits, lum };
}

// ---- one transit sample -------------------------------------------------------------------------
function sample(ctx, topicKey, topic, date, md, ad, eclipses) {
  const T = K.transitAt(ctx, date);
  const P = ctx.P, Lg = ctx.lagna, Mo = ctx.moon;
  const J = T.Jupiter.sign, S = T.Saturn.sign, M = T.Mars.sign, R = T.Rahu.sign, Kt = T.Ketu.sign;
  const adverse = topic.polarity === "adverse";
  const hits = [];
  const add = (id, text, v) => { if (v) hits.push({ id, text, v: round2(v) }); };
  const houses = Object.keys(topic.houses).map(Number);
  const main = houses.slice().sort((a, b) => topic.houses[String(b)] - topic.houses[String(a)])[0];
  const V = K.varga(ctx, topic.varga || 9);
  const vAsc = V.asc, vMoon = V.sign("Moon");
  const sm = houseFrom(S, Mo), jm = houseFrom(J, Mo);
  const marsSat = M === S || (K.aspects("Mars", M, S) && K.aspects("Saturn", S, M)) || houseFrom(S, M) === 7;
  const ragged = marsSat && (R === M || R === S || Kt === M || Kt === S);
  // GDV.T10 bhava destruction set
  const sMain = signAt(Lg, main);
  const destroy = [];
  [8, 12].forEach(d => {
    const l = SIGN_LORD[signAt(sMain, d)];
    [P[l].sign, K.varga(ctx, 9).sign(l)].forEach(sg => [0, 4, 8].forEach(k => destroy.push((sg + k) % 12)));
  });
  if (!adverse) {
    houses.forEach(h => {
      const f = topic.houses[String(h)];
      if (inf("Jupiter", J, signAt(Lg, h))) add("GDV.T2", "Jupiter on or aspecting the " + ord(h) + " house", TW.jupiterOnBhava * f);
      if (inf("Jupiter", J, signAt(Mo, h))) add("GDV.T2", "Jupiter on or aspecting the " + ord(h) + " from the Moon", TW.jupiterOnMoonBhava * f);
    });
    const lord = SIGN_LORD[sMain];
    if (inf("Jupiter", J, P[lord].sign)) add("GDV.T11", "Jupiter on or aspecting natal " + ord(main) + " lord " + lord, TW.jupiterOnLord);
    (topic.karakas || []).forEach(k => { if (inf("Jupiter", J, P[k].sign)) add("GDV.T11", "Jupiter on or aspecting Karaka " + k, TW.jupiterOnKaraka); });
    if (topic.varga && topic.varga !== 1) {
      if (inf("Jupiter", J, vAsc)) add("GDV.T2", "Jupiter on or aspecting the D" + topic.varga + " Lagna sign", TW.jupiterOnVargaLagna);
      if (inf("Jupiter", J, vMoon)) add("GDV.T2", "Jupiter on or aspecting the D" + topic.varga + " Moon sign", TW.jupiterOnVargaMoon);
    }
    [md, ad].filter((x, i, a) => x && a.indexOf(x) === i).forEach(n => { if (inf("Jupiter", J, P[n].sign)) add("GDV.T12", "Jupiter on or aspecting the period lord " + n, TW.jupiterOnDasaLord); });
    if (isIn(jm, [2, 5, 7, 9, 11])) add("GDV.T4", "Jupiter " + ord(jm) + " from the Moon, favourable", TW.jupiterGoodFromMoon);
    else if (isIn(jm, [4, 8, 12])) add("GDV.T4", "Jupiter " + ord(jm) + " from the Moon", TW.jupiterBadFromMoon);
    if (T.jupCombust) add("GDV.T9", "Jupiter combust in transit, auspicious work suspended", TW.jupiterCombust);
    if (topic.dasaRule === "marriage") {
      const s7 = signAt(Lg, 7), l7 = SIGN_LORD[s7];
      const D9 = K.varga(ctx, 9);
      if (inf("Saturn", S, D9.asc) || inf("Saturn", S, signAt(D9.asc, 7)) || inf("Saturn", S, s7)) add("GDV.T11", "Saturn on or aspecting the Navamsa Lagna, Navamsa 7th or the 7th", TW.saturnMarriageTrigger);
      const nodePts = [s7, D9.sign("Moon"), D9.sign(SIGN_LORD[D9.asc])];
      if (nodePts.some(p => p === R || p === Kt)) add("GDV.T11", "the nodal axis across the 7th, the Navamsa Moon or the Navamsa Lagna lord", TW.nodesAcrossMarriage);
      if (inf("Mars", M, P.Venus.sign) || inf("Mars", M, P[l7].sign)) add("GDV.T11", "Mars on or aspecting Venus or the 7th lord", TW.marsOnVenusMarriage);
    } else if (topic.varga && topic.varga !== 1) {
      [["Lagna", vAsc], ["Moon", vMoon]].forEach(([nm, sg]) => {
        if (S === sg) add("GDV.T2", "Saturn over the D" + topic.varga + " " + nm + " sign" + (inf("Jupiter", J, sg) ? ", held in check by Jupiter" : ""), inf("Jupiter", J, sg) ? TW.saturnOnVargaHeldByJupiter : TW.saturnOnVargaPositive);
      });
    }
    if (sm === 8) add("GDV.T4", "Ashtama Sani, Saturn 8th from the Moon", TW.ashtamaSani);
    else if (isIn(sm, [12, 1, 2])) add("GDV.T4", "Sade Sati, Saturn " + ord(sm) + " from the Moon", TW.sadeSati);
    else if (sm === 4) add("GDV.T4", "Ardha Ashtama, Saturn 4th from the Moon", TW.ardhaAshtama);
    else if (sm === 7) add("GDV.T4", "Saturn 7th from the Moon", TW.saturnSeventhFromMoon);
    else if (isIn(sm, [3, 6, 11])) add("GDV.T4", "Saturn " + ord(sm) + " from the Moon, favourable", TW.saturnGoodFromMoon);
    if (S === P.Saturn.sign) add("GDV.T5", "Saturn over natal Saturn", TW.saturnOnNatalSaturn);
    if (marsSat) add("GDV.T6", "Mars and Saturn in contact" + (ragged ? " with a node" : ""), ragged ? TW.marsSaturnRahu : TW.marsSaturnContact);
    if (isIn(S, destroy)) add("GDV.T10", "Saturn over the sign of the 8th or 12th lord from the " + ord(main) + ", or its trine", TW.bhavaDestructionSaturn);
  } else {
    houses.forEach(h => {
      const f = topic.houses[String(h)];
      if (inf("Saturn", S, signAt(Lg, h))) add("GDV.T2", "Saturn on or aspecting the " + ord(h) + " house", 0.5 * f);
    });
    if (topic.varga && topic.varga !== 1 && (S === vAsc || S === vMoon)) add("GDV.T2", "Saturn over the D" + topic.varga + (S === vAsc ? " Lagna" : " Moon") + " sign", 1);
    if (sm === 8) add("GDV.T4", "Ashtama Sani, Saturn 8th from the Moon", 1);
    else if (isIn(sm, [12, 1, 2])) add("GDV.T4", "Sade Sati, Saturn " + ord(sm) + " from the Moon", 0.5);
    else if (sm === 4) add("GDV.T4", "Ardha Ashtama, Saturn 4th from the Moon", 0.5);
    if (S === P.Saturn.sign) add("GDV.T5", "Saturn over natal Saturn", 0.5);
    if (marsSat) add("GDV.T6", "Mars and Saturn in contact" + (ragged ? " with a node" : ""), ragged ? 1 : 0.75);
    if (isIn(S, destroy)) add("GDV.T10", "Saturn over the sign of the 8th or 12th lord from the " + ord(main) + ", or its trine", 0.75);
    const protect = inf("Jupiter", J, sMain) || [md, ad].filter(Boolean).some(n => inf("Jupiter", J, P[n].sign));
    if (protect) add("GDV.T12", "Jupiter protects the house or the period lords", -0.75);
    if (topicKey === "health") {
      const s6 = signAt(Lg, 6);
      const l6 = SIGN_LORD[s6], l12 = SIGN_LORD[signAt(Lg, 12)];
      const n = [T[l6] && T[l6].sign === s6, S === s6, T.Sun.sign === s6, T[l12] && T[l12].sign === s6].filter(Boolean).length;
      if (n >= 2) add("GDV.HL3", "6th lord, Saturn, Sun or 12th lord transiting the 6th, the surgery pattern", 0.5);
    }
  }
  // GDV.T8 sensitive points
  K.sensitivePoints(ctx).forEach(pt => {
    if (J === pt.sign) add("GDV.T8", "Jupiter over the " + pt.name, adverse ? -TW.sensitivePointBenefic : TW.sensitivePointBenefic);
    const mal = [["Saturn", S], ["Rahu", R], ["Mars", M]].filter(x => x[1] === pt.sign).map(x => x[0]);
    if (mal.length) add("GDV.T8", mal.join(" and ") + " over the " + pt.name, adverse ? -TW.sensitivePointMalefic : TW.sensitivePointMalefic);
  });
  // GDV.T7 eclipses in the six months before this sample
  (eclipses || []).forEach(e => {
    const dt = date.getTime() - e.date.getTime();
    if (dt < 0 || dt > 183 * DAY) return;
    const eh = eclipseHits(ctx, e, md, ad);
    if (!eh.hits.length) return;
    const v = (eh.lum ? 1 : 0.5) * Math.abs(TW.eclipseOnSensitive);
    add("GDV.T7", e.kind + " eclipse of " + K.fmtDate(e.date) + " on the " + eh.hits.join(" and ") + (eh.lum ? ", in a period of a luminary or node" : ""), adverse ? v : -v);
  });
  const v = round2(hits.reduce((s, h) => s + h.v, 0));
  return { date, v, hits, J, S, R };
}

// ---- one window ---------------------------------------------------------------------------------
function scanWindow(ctx, topicKey, topic, start, end, md, ad, eclipses, step) {
  const st = (step || TW.stepDays) * DAY;
  const samples = [];
  for (let t = start.getTime() + st / 2; t < end.getTime(); t += st) samples.push(sample(ctx, topicKey, topic, new Date(t), md, ad, eclipses));
  if (!samples.length) samples.push(sample(ctx, topicKey, topic, new Date((start.getTime() + end.getTime()) / 2), md, ad, eclipses));
  const best = samples.reduce((a, b) => (b.v > a.v ? b : a));
  const mean = samples.reduce((s, x) => s + x.v, 0) / samples.length;
  return { best, mean: round2(mean), score: round2(0.7 * best.v + 0.3 * mean), n: samples.length };
}

module.exports = { sample, scanWindow, findEclipses, eclipseHits };
