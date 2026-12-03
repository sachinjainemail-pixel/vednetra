/*
 * GDV ENGINE dasa. Vimshottari only (GDV.V1). The author tested Yogini and Ashtottari against
 * Vimshottari on the same charts and rejects combining Dasa systems. Vimshottari runs once in a
 * life, so the results it grants are unique to that Dasa.
 *
 * Significators. For marriage the author's own Rules I, II and III (Clues to Interpreting Charts,
 * Marriage Timing, and Art of Interpreting Horoscopes chapter 9) are applied exactly. For the other
 * positive topics the same rule frame is applied to the topic house, labelled as the engine's
 * generalisation. For adverse topics the period lords are the afflictors of the house.
 */
"use strict";
const K = require("./core");
const { W, SIGN_LORD, SEVEN, NINE, DUSTHANA, signAt, houseFrom, round2, sum, ord, isIn } = K;
const DW = W.dasa;

function strength(ctx, n) {
  if (n === "Rahu" || n === "Ketu") return strength(ctx, K.nodeProxy(ctx, n).proxy) * 0.9;
  const sb = ctx.shadbala[n];
  return sb !== undefined ? sb : 1 + K.condition(ctx, n).v / 4;
}

function significators(ctx, topicKey, topic) {
  const S = {};
  const add = (n, w, role) => { if (!n || w <= 0) return; if (!S[n]) S[n] = { w: 0, roles: [] }; S[n].w = round2(S[n].w + w); S[n].roles.push(role); };
  const Lg = ctx.lagna, P = ctx.P;
  const D9 = K.varga(ctx, 9);
  if (topic.polarity === "adverse") return afflictors(ctx, topicKey, topic, S, add);
  if (topic.dasaRule === "marriage") {
    const s7 = signAt(Lg, 7), l7 = SIGN_LORD[s7];
    // Rule I
    K.occupants(ctx, s7).forEach(n => add(n, 3, "Rule I occupies the 7th"));
    K.aspectingPlanets(ctx, s7).forEach(n => add(n, 3, "Rule I aspects the 7th"));
    add(l7, 3, "Rule I owns the 7th");
    // Rule II A, the stronger of the Rasi and Navamsa dispositors of the 7th lord
    const a1 = SIGN_LORD[P[l7].sign], a2 = SIGN_LORD[D9.sign(l7)];
    if (a1 === a2) add(a1, 2, "Rule II A Rasi and Navamsa dispositor of the 7th lord");
    else {
      const [st, wk] = strength(ctx, a1) >= strength(ctx, a2) ? [a1, a2] : [a2, a1];
      add(st, 2, "Rule II A stronger dispositor of the 7th lord");
      add(wk, 1.2, "Rule II A weaker dispositor of the 7th lord");
    }
    // Rule II B, Venus and the Moon
    const [vs, vw] = strength(ctx, "Venus") >= strength(ctx, "Moon") ? ["Venus", "Moon"] : ["Moon", "Venus"];
    add(vs, 2, "Rule II B the stronger of Venus and Moon");
    add(vw, 1.2, "Rule II B the other of Venus and Moon");
    // Rule III
    add(SIGN_LORD[P[SIGN_LORD[signAt(Lg, 2)]].sign], 1, "Rule III sign lord of the 2nd lord");
    K.occupants(ctx, P[l7].sign).filter(n => n !== l7).forEach(n => add(n, 1, "Rule III joins the 7th lord"));
    add(SIGN_LORD[signAt(Lg, 9)], 1, "Rule III 9th lord");
    add(SIGN_LORD[signAt(Lg, 10)], 1, "Rule III 10th lord");
  } else {
    Object.keys(topic.houses).map(Number).forEach(h => {
      const f = topic.houses[String(h)];
      const s = signAt(Lg, h), lord = SIGN_LORD[s];
      K.occupants(ctx, s).forEach(n => add(n, 3 * f, "occupies the " + ord(h)));
      K.aspectingPlanets(ctx, s).forEach(n => add(n, 2 * f, "aspects the " + ord(h)));
      add(lord, 3 * f, "owns the " + ord(h));
      const d1 = SIGN_LORD[P[lord].sign], d9 = SIGN_LORD[D9.sign(lord)];
      if (d1 !== lord) add(d1, 1.5 * f, "Rasi dispositor of the " + ord(h) + " lord");
      if (d9 !== lord) add(d9, 1.5 * f, "Navamsa dispositor of the " + ord(h) + " lord");
      K.occupants(ctx, P[lord].sign).filter(n => n !== lord).forEach(n => add(n, 1 * f, "joins the " + ord(h) + " lord"));
      const sm = signAt(ctx.moon, h);
      K.occupants(ctx, sm).forEach(n => add(n, 1 * f, "occupies the " + ord(h) + " from the Moon"));
      add(SIGN_LORD[sm], 1 * f, "owns the " + ord(h) + " from the Moon");
    });
    (topic.karakas || []).forEach(k => add(k, 2, "Karaka"));
    if (topicKey === "foreign") add(SIGN_LORD[signAt(Lg, 12)], 1, "12th lord, qualified to give foreign travel");
    if (topicKey === "career" || topicKey === "wealth") add(SIGN_LORD[Lg], 1, "Lagna lord, a venture begun in its Dasa grows");
    if (topicKey === "education") add(SIGN_LORD[signAt(Lg, 5)], 1, "5th lord Dasa gives education, Jataka Tattwa");
    if (topicKey === "spirituality") add(SIGN_LORD[signAt(Lg, 5)], 1, "5th lord Dasa brings spiritual culmination");
  }
  addNodes(ctx, S, add);
  return S;
}

function afflictors(ctx, topicKey, topic, S, add) {
  const Lg = ctx.lagna, P = ctx.P;
  Object.keys(topic.houses).map(Number).forEach(h => {
    const f = topic.houses[String(h)];
    const s = signAt(Lg, h), lord = SIGN_LORD[s];
    [6, 8, 12].forEach(d => add(SIGN_LORD[signAt(s, d)], 1.5 * f, ord(d) + " lord from the " + ord(h)));
    K.occupants(ctx, s).filter(n => K.naturalNature(ctx, n) < 0).forEach(n => add(n, 2 * f, "malefic in the " + ord(h)));
    K.aspectingPlanets(ctx, s).filter(n => K.naturalNature(ctx, n) < 0).forEach(n => add(n, 1.5 * f, "malefic aspecting the " + ord(h)));
    [6, 8, 12].forEach(d => K.occupants(ctx, signAt(s, d)).filter(n => K.naturalNature(ctx, n) < 0).forEach(n => add(n, 1 * f, "malefic " + ord(d) + " from the " + ord(h))));
    if (K.condition(ctx, lord).v < 0) add(lord, 1 * f, "weak lord of the " + ord(h));
  });
  add(SIGN_LORD[signAt(Lg, 6)], 1, "6th lord, Dasa of the 6th lord");
  add(SIGN_LORD[signAt(Lg, 8)], 1, "8th lord, Dasa of the 8th lord");
  if (topicKey === "health" || topicKey === "longevity") {
    const s6 = signAt(Lg, 6);
    K.occupants(ctx, s6).forEach(n => add(n, 1.5, "occupies the 6th, onset of illness"));
    K.aspectingPlanets(ctx, s6).forEach(n => add(n, 1, "aspects the 6th, onset of illness"));
    add(SIGN_LORD[signAt(Lg, 2)], 1, "2nd lord, a Maraka");
    add(SIGN_LORD[signAt(Lg, 7)], 1, "7th lord, a Maraka");
  }
  if (topicKey === "loss") add(SIGN_LORD[signAt(Lg, 12)], 1.5, "12th lord, expenditure and loss");
  K.badhaka(ctx, ctx.lagnaLon, Lg, "Lagna").planets.forEach(b => add(b.name, 1.5, "Badhaka, its Dasa gives distress"));
  SEVEN.forEach(n => { const kd = K.kendradhipati(ctx, n); if (kd.active) add(n, kd.severity, "Kendradhipati Dosha planet"); });
  (topic.karakas || []).forEach(k => { const v = K.condition(ctx, k).v; if (v < 0) add(k, 1, "afflicted Karaka"); });
  addNodes(ctx, S, add);
  return S;
}

// GDV.N1 a node that is not already a significator reflects the planet it joins or its sign lord.
function addNodes(ctx, S, add) {
  ["Rahu", "Ketu"].forEach(n => {
    const px = K.nodeProxy(ctx, n);
    if (S[px.proxy] && !S[n]) add(n, round2(0.8 * S[px.proxy].w), "reflects " + px.proxy + ", " + px.via);
  });
}

// ---- Vimshottari periods ---------------------------------------------------------------------------
function periods(ctx, from, to, depth) {
  const out = [];
  ctx.C.vimshottari.timeline.forEach(md => {
    if (md.end <= from || md.start >= to) return;
    const ads = ctx.VC.subPeriods(md, "AD");
    ads.forEach((ad, i) => {
      if (ad.end <= from || ad.start >= to) return;
      const row = { md: md.lord, ad: ad.lord, start: ad.start, end: ad.end, mdStart: md.start, mdEnd: md.end, last: i === ads.length - 1, adObj: ad };
      if (depth === "PD") ctx.VC.subPeriods(ad, "PD").forEach(pd => {
        if (pd.end <= from || pd.start >= to) return;
        out.push(Object.assign({}, row, { pd: pd.lord, start: pd.start, end: pd.end }));
      });
      else out.push(row);
    });
  });
  return out;
}

function atmakaraka(ctx) {
  return SEVEN.slice().sort((a, b) => ctx.P[b].deg - ctx.P[a].deg)[0];
}

// Score of one Dasa and Bhukti pair for a topic.
function scorePair(ctx, topicKey, topic, S, md, ad) {
  const items = [];
  const add = (id, text, v) => { if (v) items.push({ id, text, v: round2(v) }); };
  const adverse = topic.polarity === "adverse";
  const sg = sign => (adverse ? -sign : sign);
  const wMD = S[md.md] ? S[md.md].w : 0, wAD = S[md.ad] ? S[md.ad].w : 0;
  if (wMD) add("GDV.V2", "Dasa lord " + md.md + " " + S[md.md].roles.slice(0, 3).join(", "), DW.mdFactor * wMD);
  if (wAD) add("GDV.V2", "Bhukti lord " + md.ad + " " + S[md.ad].roles.slice(0, 3).join(", "), DW.adFactor * wAD);
  const q = n => K.functional(ctx, n, ctx.lagna).v + 0.5 * K.naturalNature(ctx, n);
  add("GDV.V2", "functional and natural nature of " + md.md + " and " + md.ad, sg(DW.qualityFactor * (q(md.md) + (md.md === md.ad ? 0 : q(md.ad)))));
  const P = ctx.P;
  const rel = houseFrom(P[md.ad].sign, P[md.md].sign);
  const D9 = K.varga(ctx, 9);
  const rel9 = houseFrom(D9.sign(md.ad), D9.sign(md.md));
  const sixEight = md.md !== md.ad && (rel === 6 || rel === 8);
  const sixEight9 = md.md !== md.ad && (rel9 === 6 || rel9 === 8);
  if (topic.dasaRule === "marriage") {
    if (rel === 7 && md.md !== md.ad) add("GDV.M4", md.ad + " is in the 7th from Dasa lord " + md.md, DW.seventhFromDasaLord);
    if (md.ad === K.SIGN_LORD[D9.asc]) add("GDV.M5", md.ad + " is the Navamsa Lagna lord", DW.navamsaLagnaLordBhukti);
    if (md.ad === K.SIGN_LORD[signAt(D9.asc, 7)]) add("GDV.M5", md.ad + " is the lord of the 7th Navamsa", DW.navamsaSeventhLordBhukti);
    if (sixEight || sixEight9) add("GDV.V4", "Dasa and Bhukti lords are 6 and 8 apart in " + (sixEight ? "Rasi" : "Navamsa") + ", a change of status", DW.shashtashtakaMarriage);
    // GDV.M7 Art of Interpreting Horoscopes, Timing Marriage from Navamsa Clues, items d and e
    const ak = atmakaraka(ctx);
    if (md.ad === ak) add("GDV.M7", md.ad + " is the Atmakaraka, its Bhukti strengthens marriage", DW.atmakarakaBhuktiMarriage);
    else if (md.ad !== "Rahu" && md.ad !== "Ketu" && D9.sign(md.ad) === D9.sign(ak)) add("GDV.M7", md.ad + " occupies the Karakamsa", DW.karakamsaOccupantBhukti);
  } else {
    if (sixEight) add("GDV.V4", "Dasa and Bhukti lords are 6 and 8 apart, mutually adverse", sg(DW.shashtashtaka));
    if (md.md !== md.ad && (rel === 2 || rel === 12)) add("GDV.V5", "Dasa and Bhukti lords are 2 and 12 apart, a slip between the cup and the lip", sg(DW.dwirdwadasa));
  }
  if (md.last) add("GDV.V3", "last Bhukti of the Dasa, Dasa chidra, never supportive of decisions", sg(DW.chidra));
  if ((md.md === "Venus" && md.ad === "Jupiter") || (md.md === "Jupiter" && md.ad === "Venus")) add("GDV.V7", "Venus and Jupiter mutual periods are not good generally", sg(DW.venusJupiterMutual));
  const houses = Object.keys(topic.houses).map(Number);
  const kdM = K.kendradhipati(ctx, md.md), kdA = K.kendradhipati(ctx, md.ad);
  const relF = topic.relational ? 1 : 0.5;
  if (kdM.active && (houses.some(h => isIn(h, kdM.houses)) || topic.relational)) add("GDV.K3", md.md + " Dasa carries its Kendradhipati Dosha in full", sg(DW.kdInDasa * kdM.severity * relF));
  if (kdA.active && md.md !== md.ad && K.functional(ctx, md.md, ctx.lagna).v < 0) add("GDV.K3", md.ad + " Bhukti shows Kendradhipati Dosha within the Dasa of a functional malefic", sg(DW.kdInBhukti * kdA.severity * relF));
  const bad = K.badhaka(ctx, ctx.lagnaLon, ctx.lagna, "Lagna").planets.map(b => b.name);
  if (isIn(md.md, bad)) add("GDV.B3", md.md + " is a Badhaka, its Dasa brings distress", sg(DW.badhakaDasa));
  if (topicKey === "career") {
    const ak = atmakaraka(ctx);
    if (md.ad === ak && md.md !== ak) add("GDV.V6", "Bhukti of the Atmakaraka " + ak + " when the Dasa is not his own rarely confers high office", -0.5);
    if (md.ad === K.SIGN_LORD[ctx.lagna]) add("GDV.V6", "Bhukti of the Lagna lord revives Raja Yogas", 0.5);
  }
  const total = round2(sum(items.map(i => i.v)));
  return { items, total, wMD, wAD };
}

module.exports = { significators, periods, scorePair, atmakaraka, strength };
