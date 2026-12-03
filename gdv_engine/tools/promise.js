/*
 * GDV ENGINE promise. Is the event in the chart at all.
 *
 * The author's first angle of interpretation (Advanced Principles chapter 12): see if a specific event
 * is present in the chart and identify it with a fair degree of definiteness. Only then time it.
 * The Bhava is read from the Lagna and from the Moon sign with equal strength (GDV.R1), with its lord,
 * its occupants and aspects, the Dusthana tests (GDV.D1 to GDV.D8), the Karaka (GDV.D4), Kendradhipati
 * Dosha (GDV.K1 to GDV.K5), Badhaka as a catalyst only (GDV.B2), and the varga of the topic as a
 * confirmation that cannot create a promise the Rasi does not hold (GDV.R2).
 */
"use strict";
const _fs = require("fs"), _path = require("path");
const NORMS = (() => { try { return JSON.parse(_fs.readFileSync(_path.join(__dirname, "..", "data", "norms.json"), "utf8")); } catch (e) { return null; } })();
const K = require("./core");
const { W, SIGN_LORD, NINE, SEVEN, DUSTHANA, houseFrom, signAt, round2, sum, ord, isIn, mod12 } = K;
const PW = W.promise;

function item(id, text, v) { return { id, text, v: round2(v) }; }

// ---- one Bhava from one reference sign ------------------------------------------------------------
function evalBhava(ctx, ref, refName, h, topic) {
  const s = signAt(ref, h);
  const lord = SIGN_LORD[s];
  const out = [];
  const lagnaLord = SIGN_LORD[ref];
  // occupants
  K.occupants(ctx, s).forEach(n => {
    let v, why;
    if (n === lord) { v = PW.occupantOwnLord; why = n + " occupies its own house"; }
    else if ((n === "Rahu" || n === "Ketu") && isIn(h, [3, 6, 11])) { v = PW.rahuInUpachaya; why = n + " in the " + ord(h) + " promotes material fortune"; }
    else {
      const nat = K.naturalNature(ctx, n);
      v = nat > 0 ? PW.occupantBenefic : PW.occupantMalefic;
      const dg = K.dignityIn(ctx, n);
      v += 0.5 * dg.v;
      why = n + (nat > 0 ? " a natural benefic" : " a natural malefic") + " occupies, " + dg.label;
    }
    if (n === lagnaLord && n !== lord) { v += PW.lagnaLordOccupies; why += ", and as Lagna lord promotes the house"; }
    out.push(item("GDV.V2", why, v));
  });
  // aspects, judged from Rasi positions (GDV.R3)
  K.aspectingPlanets(ctx, s).forEach(n => {
    if (n === lord) { out.push(item("GDV.R3", lord + " aspects its own house", PW.lordAspectsOwnHouse)); return; }
    const nat = K.naturalNature(ctx, n);
    out.push(item("GDV.R3", n + " aspects the house, " + (nat > 0 ? "benefic" : "malefic"), nat > 0 ? PW.aspectBenefic : PW.aspectMalefic));
  });
  // kartari
  const side = sg => K.occupants(ctx, sg).map(n => K.naturalNature(ctx, n));
  const L = side(mod12(s - 1)), R = side(mod12(s + 1));
  if (L.length && R.length) {
    if (L.every(x => x < 0) && R.every(x => x < 0)) out.push(item("GDV.D5", "the house is hemmed between malefics, Papakartari", PW.papaKartari));
    else if (L.every(x => x > 0) && R.every(x => x > 0)) out.push(item("GDV.D5", "the house is hemmed between benefics, Shubhakartari", PW.shubhaKartari));
  }
  // lord
  const lp = ctx.P[lord];
  const fromRef = houseFrom(lp.sign, ref), fromBhava = houseFrom(lp.sign, s);
  if (isIn(fromRef, DUSTHANA)) {
    if (isIn(h, DUSTHANA)) out.push(item("GDV.D6", ord(h) + " lord " + lord + " in the " + ord(fromRef) + ", a Dusthana lord in a Dusthana, " + ({ 6: "Harsha", 8: "Sarala", 12: "Vimala" })[h] + " Yoga", PW.dusthanaLordInDusthana));
    else out.push(item("GDV.D1", ord(h) + " lord " + lord + " in the " + ord(fromRef) + " from " + refName + ", " + (dusthanaYogaName(h) || "the house comes under baneful influence"), PW.lordInDusthanaFromLagna));
  } else if (isIn(fromRef, [1, 4, 5, 7, 9, 10])) {
    out.push(item("GDV.D1", ord(h) + " lord " + lord + " in the " + ord(fromRef) + " from " + refName + ", a Kendra or trine", PW.lordInKendraTrikona));
  }
  if (h !== 1 && isIn(fromBhava, DUSTHANA) && !isIn(h, DUSTHANA)) out.push(item("GDV.D2", ord(h) + " lord " + lord + " is " + ord(fromBhava) + " from its own house, which weakens the house", PW.lordInDusthanaFromBhava));
  const dg = K.dignityIn(ctx, lord);
  if (dg.v) out.push(item("GDV.D1", ord(h) + " lord " + lord + " is " + dg.label, PW.lordDignityFactor * dg.v));
  if (lp.combust && lord !== "Sun" && lord !== "Moon") out.push(item("GDV.D1", ord(h) + " lord " + lord + " is combust", PW.lordCombust));
  K.occupants(ctx, lp.sign).filter(n => n !== lord).forEach(n => {
    const nat = K.naturalNature(ctx, n);
    out.push(item("GDV.D1", ord(h) + " lord " + lord + " joined by " + n + (nat > 0 ? ", a benefic" : ", a malefic"), nat > 0 ? PW.lordWithBenefic : PW.lordWithMalefic));
  });
  // malefics 6, 8, 12 from the Bhava
  [6, 8, 12].forEach(d => {
    K.occupants(ctx, signAt(s, d)).forEach(n => {
      if (K.naturalNature(ctx, n) < 0) out.push(item("GDV.D3", n + " a malefic in the " + ord(d) + " from the house damages it", PW.maleficInDusthanaFromBhava));
    });
  });
  // Kendradhipati, Lagna based only
  if (ref === ctx.lagna) {
    const kd = K.kendradhipati(ctx, lord);
    if (kd.active && isIn(h, kd.houses)) {
      const f = topic && topic.relational ? 1 : PW.kendradhipatiMaterialFactor;
      out.push(item("GDV.K1", kd.reason + ", hitting this house", PW.kendradhipati * kd.severity * f));
    }
  }
  return { ref: refName, house: h, sign: s, lord, items: out, total: round2(sum(out.map(x => x.v))) };
}

function dusthanaYogaName(h) {
  return ({ 1: "", 2: "Nisva Yoga", 3: "Mriti Yoga", 4: "Kuhu Yoga", 5: "Pamara Yoga", 7: "Dushkriti Yoga", 9: "the 9th lord in a Dusthana brings setbacks", 10: "Duryoga", 11: "Daridra Yoga" })[h] || "";
}

// ---- the Karaka ---------------------------------------------------------------------------------
function evalKaraka(ctx, k) {
  const p = ctx.P[k];
  const out = [];
  const h = houseFrom(p.sign, ctx.lagna);
  const desirable = (k === "Jupiter" && h === 6) || (k === "Mercury" && h === 8) || (k === "Venus" && h === 12);
  if (isIn(h, DUSTHANA)) out.push(desirable ? item("GDV.D6", k + " in the " + ord(h) + " is said to be desirable", PW.karakaDesirableDusthana) : item("GDV.D4", "Karaka " + k + " in the " + ord(h) + ", a Dusthana", PW.karakaInDusthana));
  else if (isIn(h, [1, 4, 5, 7, 9, 10])) out.push(item("GDV.D4", "Karaka " + k + " in the " + ord(h) + ", a Kendra or trine", PW.karakaKendraTrikona));
  const dg = K.dignityIn(ctx, k);
  if (dg.v) out.push(item("GDV.D4", "Karaka " + k + " is " + dg.label, 0.5 * dg.v));
  if (p.combust && k !== "Sun" && k !== "Moon" && dg.label !== "node") out.push(item("GDV.D4", "Karaka " + k + " is combust", -0.5));
  [6, 8, 12].forEach(d => {
    K.occupants(ctx, signAt(p.sign, d)).forEach(n => {
      if (n !== k && K.naturalNature(ctx, n) < 0) out.push(item("GDV.D4", n + " a malefic in the " + ord(d) + " from Karaka " + k, PW.maleficFromKaraka));
    });
  });
  if (k !== "Jupiter" && K.aspects("Jupiter", ctx.P.Jupiter.sign, p.sign)) out.push(item("GDV.D4", "Jupiter aspects Karaka " + k, PW.jupiterAspectOnKaraka));
  return { karaka: k, items: out, total: round2(sum(out.map(x => x.v))) };
}

// ---- the varga of the topic, GDV.R2 and GDV.T2 ----------------------------------------------------
function evalVarga(ctx, topic, mainHouse) {
  const div = topic.varga;
  if (!div || div === 1) return { div: 1, items: [], total: 0 };
  const V = K.varga(ctx, div);
  const out = [];
  const asc = V.asc;
  const inSign = sg => NINE.filter(n => V.sign(n) === sg);
  const nat = n => K.naturalNature(ctx, n);
  inSign(asc).forEach(n => out.push(item("GDV.R2", "D" + div + " Lagna holds " + n, nat(n) > 0 ? 0.5 : -0.5)));
  NINE.forEach(n => { const s = V.sign(n); if (s !== asc && K.aspects(n, s, asc)) out.push(item("GDV.R2", n + " aspects the D" + div + " Lagna", nat(n) > 0 ? 0.25 : -0.25)); });
  const Ls = inSign(mod12(asc - 1)).map(nat), Rs = inSign(mod12(asc + 1)).map(nat);
  if (Ls.length && Rs.length && Ls.every(x => x < 0) && Rs.every(x => x < 0)) out.push(item("GDV.R2", "D" + div + " Lagna is under Papakartari", -1));
  const vl = SIGN_LORD[asc];
  const vlh = houseFrom(V.sign(vl), asc);
  if (isIn(vlh, DUSTHANA)) out.push(item("GDV.R2", "D" + div + " Lagna lord " + vl + " in the " + ord(vlh), -0.5));
  else if (isIn(vlh, [1, 4, 5, 7, 9, 10])) out.push(item("GDV.R2", "D" + div + " Lagna lord " + vl + " in the " + ord(vlh), 0.5));
  const bl = SIGN_LORD[signAt(ctx.lagna, mainHouse)];
  const blh = houseFrom(V.sign(bl), asc);
  if (isIn(blh, DUSTHANA)) out.push(item("GDV.R2", "Rasi " + ord(mainHouse) + " lord " + bl + " falls " + ord(blh) + " in D" + div, -0.5));
  else if (isIn(blh, [1, 4, 5, 7, 9, 10])) out.push(item("GDV.R2", "Rasi " + ord(mainHouse) + " lord " + bl + " falls " + ord(blh) + " in D" + div, 0.5));
  (topic.karakas || []).forEach(k => {
    const kh = houseFrom(V.sign(k), asc);
    if (isIn(kh, DUSTHANA)) out.push(item("GDV.R2", "Karaka " + k + " falls " + ord(kh) + " in D" + div, -0.25));
  });
  if (div === 9) {
    // GDV.M3 the Lagna lord and 7th lord of the Rasi in mutual 6 and 8 in the Navamsa strain the marriage
    const l1 = SIGN_LORD[ctx.lagna], l7 = SIGN_LORD[signAt(ctx.lagna, 7)];
    const d = houseFrom(V.sign(l7), V.sign(l1));
    if (l1 !== l7 && (d === 6 || d === 8)) out.push(item("GDV.M3", "Rasi Lagna lord " + l1 + " and 7th lord " + l7 + " are 6 and 8 apart in the Navamsa", -0.5));
  }
  const total = Math.max(-PW.vargaCap, Math.min(PW.vargaCap, sum(out.map(x => x.v))));
  return { div, asc, items: out, total: round2(total) };
}

// ---- named combinations from the books, by topic --------------------------------------------------
function topicYogas(ctx, key) {
  const P = ctx.P, Lg = ctx.lagna;
  const H = n => houseFrom(P[n].sign, Lg);
  const lordOf = h => SIGN_LORD[signAt(Lg, h)];
  const out = [];
  const add = (id, text, v) => out.push(item(id, text, v));
  const conj = (a, b) => P[a].sign === P[b].sign;
  const aspOrConj = (n, sg) => P[n].sign === sg || K.aspects(n, P[n].sign, sg);
  const dual = s => isIn(s, [2, 5, 8, 11]);
  if (key === "marriage" || key === "marital_discord") {
    const s7 = signAt(Lg, 7), s8 = signAt(Lg, 8);
    // GDV.M6 Mars in the 7th or 8th from Lagna, Moon or Venus
    ["Lagna", "Moon", "Venus"].forEach(r => {
      const base = r === "Lagna" ? Lg : P[r].sign;
      const d = houseFrom(P.Mars.sign, base);
      if (d === 7 || d === 8) add("GDV.M6", "Mars in the " + ord(d) + " from " + r + " strains the marital bond", -0.5);
    });
    // GDV.M8 more than one marriage
    if (dual(P.Venus.sign) && (aspOrConj("Mars", P.Venus.sign) || aspOrConj("Saturn", P.Venus.sign))) add("GDV.M8", "Venus in a dual sign under Mars or Saturn points to more than one marriage", -0.25);
    const l7 = lordOf(7);
    if (conj(l7, "Rahu")) add("GDV.M8", "7th lord " + l7 + " with Rahu, a non conformist or repeated union", -0.25);
    // GDV.M9 8th lord in the 7th impairs the 7th, the author's celibate monk example
    if (P[lordOf(8)].sign === s7 && lordOf(8) !== l7) add("GDV.M9", "8th lord " + lordOf(8) + " in the 7th impairs marriage", -1);
    // GDV.N3 Rahu in the 4th with an afflicted 8th
    if (H("Rahu") === 4 && K.occupants(ctx, s8).some(n => K.naturalNature(ctx, n) < 0)) add("GDV.N3", "Rahu in the 4th with an afflicted 8th threatens the spouse in Rahu Dasa", -0.5);
    if (H("Rahu") === 7) add("GDV.N3", "Rahu in the 7th, a marriage outside convention", 0);
    // GDV.K1 Jupiter for Gemini and Virgo in the 7th, Kendradhipati plus Maraka plus Badhaka
    if ((Lg === 2 || Lg === 5) && H("Jupiter") === 7) add("GDV.K5", "Jupiter for Gemini or Virgo Lagna in the 7th is Kendradhipati, Maraka and Badhaka together", -1);
  }
  if (key === "children") {
    const s5 = signAt(Lg, 5);
    if (P.Rahu.sign === s5 && aspOrConj("Mars", s5)) add("GDV.N3", "Rahu in the 5th under Mars, distress through loss of issue", -1);
    if (conj("Jupiter", "Rahu")) add("GDV.N3", "Jupiter the Putrakaraka with Rahu", -0.5);
    if (P[lordOf(7)].sign === s5) add("GDV.P1", "7th lord in the 5th, no children or bereft of spouse, Jataka Parijata", -0.5);
    if (isIn(H(lordOf(1)), DUSTHANA) && isIn(H(lordOf(5)), DUSTHANA) && K.dignityIn(ctx, "Jupiter").v < 0) add("GDV.P1", "Lagna and 5th lords in Dusthanas with Jupiter debilitated deny children", -1.5);
    if ((P.Jupiter.sign === s5 || K.aspects("Jupiter", P.Jupiter.sign, s5)) && !K.occupants(ctx, s5).some(n => K.naturalNature(ctx, n) < 0)) add("GDV.P2", "Jupiter on the 5th with no malefic there gives children who care", 0.75);
  }
  if (key === "education") {
    if (K.aspects("Saturn", P.Saturn.sign, Lg) && K.occupants(ctx, P[lordOf(5)].sign).some(n => n !== lordOf(5) && K.naturalNature(ctx, n) < 0)) add("GDV.E1", "Lagna aspected by Saturn and 5th lord with a malefic, a slow intellect", -0.75);
    if (H("Mercury") === 5 || (isIn(H(lordOf(5)), [1, 4, 7, 10]) && K.dignityIn(ctx, lordOf(5)).v >= 0)) add("GDV.E2", "Mercury in the 5th or a strong 5th lord in a Kendra, intelligent", 0.75);
    if (H("Mercury") === 8) add("GDV.E2", "Mercury in the 8th gives fame and distinction in learning", 0.5);
    if (H("Rahu") === 5) add("GDV.N3", "Rahu in the 5th gives very good or very poor education, it depends on Mercury", 0);
  }
  if (key === "property" || key === "vehicle") {
    const l4 = lordOf(4), l1 = lordOf(1);
    if (P[l1].sign === signAt(Lg, 4) && P[l4].sign === Lg && l1 !== l4) add("GDV.H1", "Lagna and 4th lords exchange, Grihalabha", 1);
    if (isIn(H(l4), [1, 4, 7, 10]) && K.dignityIn(ctx, l4).v >= 0 && K.aspectingPlanets(ctx, P[l4].sign).some(n => K.naturalNature(ctx, n) > 0)) add("GDV.H1", "4th lord strong in a Kendra aspected by a benefic, a house is gained", 1);
    if (P[l1].sign === signAt(Lg, 4) && P[l4].sign === signAt(Lg, 4)) add("GDV.H1", "Lagna and 4th lords in the 4th, a house all of a sudden", 0.75);
  }
  if (key === "wealth" || key === "loss") {
    const l1 = lordOf(1), l2 = lordOf(2), l9 = lordOf(9), l11 = lordOf(11), l12 = lordOf(12);
    if (conj(l1, l9) || K.aspects(l1, P[l1].sign, P[l9].sign) || K.aspects(l9, P[l9].sign, P[l1].sign)) add("GDV.F1", "Lagna lord and 9th lord linked, pulled back up after any setback", 0.75);
    if (P[l2].sign === Lg) add("GDV.F1", "2nd lord in the Lagna, a simple Dhana Yoga", 0.5);
    if (P[l12].sign === Lg && l12 !== l1) add("GDV.F2", "12th lord in the Lagna can generate heavy losses", -0.5);
    const adhi = ["Mercury", "Jupiter", "Venus"].filter(n => isIn(houseFrom(P[n].sign, ctx.moon), [6, 7, 8]));
    if (adhi.length >= 2) add("GDV.F1", "Adhi Yoga from the Moon by " + adhi.join(" and "), 0.75);
    if (isIn(H(l11), DUSTHANA)) add("GDV.F2", "11th lord in a Dusthana, Daridra Yoga", -0.5);
    if (K.dignityIn(ctx, "Jupiter").v < 0 && isIn(H("Jupiter"), DUSTHANA)) add("GDV.F2", "Jupiter debilitated in a Dusthana brings huge losses in such periods", -1);
  }
  if (key === "foreign") {
    const l1 = lordOf(1);
    const l12f = SIGN_LORD[signAt(P[l1].sign, 12)];
    const rel = K.dignityIn(ctx, l12f).v;
    if (l12f !== l1 && (rel < 0 || FRIEND_ENEMY(l1, l12f) < 0)) add("GDV.FT1", "the lord of the 12th from the Lagna lord is weak or inimical to it, the native goes abroad", 0.75);
    if (H(l1) === 12) add("GDV.FT1", "Lagna lord in the 12th, residence away from the birth place", 0.75);
    const s12 = signAt(Lg, 12);
    if (isIn(s12, K.MOVEABLE) || K.occupants(ctx, s12).some(n => n === lordOf(6) || n === lordOf(8)) || aspOrConj("Saturn", s12)) add("GDV.FT2", "12th in a moveable sign, or holding a Dusthana lord, or under Saturn, extensive travel", 0.5);
    if (H("Rahu") === 10 || H("Rahu") === 12 || H("Rahu") === 9) add("GDV.N2", "Rahu in the " + ord(H("Rahu")) + " can take the native overseas", 0.5);
  }
  if (key === "career") {
    const l10 = lordOf(10);
    if (H("Rahu") === 10 && !K.occupants(ctx, P.Rahu.sign).some(n => n !== "Rahu" && K.naturalNature(ctx, n) < 0)) add("GDV.N2", "Rahu in the 10th without affliction, innovative and excellent career", 0.75);
    if (H("Saturn") === 10) add("GDV.C1", "Saturn in the 10th can raise and then break a Raja Yoga", -0.25);
    if (conj(l10, lordOf(8)) && l10 !== lordOf(8)) add("GDV.C2", "10th lord with the 8th lord, the 8th and 10th connection can bring humiliation", -0.75);
    if (isIn(H(l10), DUSTHANA)) add("GDV.C3", "10th lord in a Dusthana is not always bad, but in the 8th under affliction it humiliates", H(l10) === 8 ? -0.5 : 0);
  }
  if (key === "health" || key === "longevity") {
    const l1 = lordOf(1), l6 = lordOf(6);
    if (isIn(H(l1), DUSTHANA) && K.occupants(ctx, P[l1].sign).some(n => n !== l1 && K.naturalNature(ctx, n) < 0)) add("GDV.HL1", "Lagna lord with a malefic in a Dusthana, weak constitution", -0.75);
    if (K.aspects(l6, P[l6].sign, Lg) || P[l6].sign === Lg) add("GDV.HL1", "6th lord on the Lagna makes one vulnerable to ailments", -0.5);
    if (conj(l1, l6) && l1 !== l6) add("GDV.HL1", "Lagna lord joined by the 6th lord is a disadvantage for health", -0.5);
    if (conj(l1, l6) && (conj(l1, "Jupiter"))) add("GDV.HL2", "Lagna and 6th lords with Jupiter, generally immune from disease", 0.75);
  }
  if (key === "litigation") {
    const l6 = lordOf(6);
    const s6 = signAt(Lg, 6);
    const strong = [l6].concat(K.occupants(ctx, s6), K.aspectingPlanets(ctx, s6)).filter((n, i, a) => a.indexOf(n) === i)
      .filter(n => n !== "Rahu" && n !== "Ketu" && K.condition(ctx, n).v >= 0.75);
    if (strong.length >= 2) add("GDV.LT1", "two or more of the 6th lord, occupant and aspecting planet are strong, enemies routed", 1);
    if (K.occupants(ctx, s6).indexOf("Mars") >= 0 && K.occupants(ctx, s6).some(n => n === "Sun" || n === "Rahu")) add("GDV.LT2", "afflicted Mars in the 6th with the Sun or Rahu, danger from anti social elements", -0.75);
  }
  return out;
}
function FRIEND_ENEMY(a, b) {
  const t = { Sun: [["Moon", "Mars", "Jupiter"], ["Venus", "Saturn"]], Moon: [["Sun", "Mercury"], []], Mars: [["Sun", "Moon", "Jupiter"], ["Mercury"]], Mercury: [["Sun", "Venus"], ["Moon"]], Jupiter: [["Sun", "Moon", "Mars"], ["Mercury", "Venus"]], Venus: [["Mercury", "Saturn"], ["Sun", "Moon"]], Saturn: [["Mercury", "Venus"], ["Sun", "Moon", "Mars"]] };
  if (!t[a]) return 0;
  return isIn(b, t[a][0]) ? 1 : isIn(b, t[a][1]) ? -1 : 0;
}

// ---- Badhaka as catalyst, GDV.B2 -------------------------------------------------------------------
function badhakaInfluence(ctx, bad, houses) {
  const hits = [];
  bad.planets.forEach(b => {
    houses.forEach(h => {
      const s = signAt(ctx.lagna, h), lord = SIGN_LORD[s];
      if (ctx.P[b.name].sign === s || K.aspects(b.name, ctx.P[b.name].sign, s) || b.name === lord || ctx.P[b.name].sign === ctx.P[lord].sign)
        hits.push(b.name + " as " + (b.full ? "full" : "partial") + " Badhaka touches the " + ord(h));
    });
  });
  return hits;
}

// ---- the whole promise --------------------------------------------------------------------------
function assessPromise(ctx, topicKey, topic, opts) {
  const houses = Object.keys(topic.houses).map(Number);
  const share = h => topic.houses[String(h)];
  const fromLagna = houses.map(h => evalBhava(ctx, ctx.lagna, "Lagna", h, topic));
  const fromMoon = houses.map(h => evalBhava(ctx, ctx.moon, "Moon", h, topic));
  const Ls = sum(fromLagna.map(b => b.total * share(b.house)));
  const Ms = sum(fromMoon.map(b => b.total * share(b.house)));
  const karakas = (topic.karakas || []).map(k => evalKaraka(ctx, k));
  const Ks = karakas.length ? sum(karakas.map(k => k.total)) / karakas.length : 0;
  const mainHouse = houses.slice().sort((a, b) => share(b) - share(a))[0];
  const vg = evalVarga(ctx, topic, mainHouse);
  const yogas = topicYogas(ctx, topicKey);
  const Ys = sum(yogas.map(y => y.v));
  const badL = K.badhaka(ctx, ctx.lagnaLon, ctx.lagna, "Lagna");
  const badM = K.badhaka(ctx, ctx.P.Moon.lon, ctx.moon, "Moon");
  let rasi = PW.lagnaWeight * Ls + PW.moonWeight * Ms + PW.karakaWeight * Ks + Ys;
  const catalyst = [];
  if (rasi < 0) {
    badhakaInfluence(ctx, badL, houses).concat(badhakaInfluence(ctx, badM, houses)).forEach(t => catalyst.push(item("GDV.B2", t + " and aggravates an existing affliction", PW.badhakaCatalyst)));
    rasi += sum(catalyst.map(c => c.v));
  }
  let total = rasi + PW.vargaWeight * vg.total;
  // GDV.R2 the varga cannot create a promise the Rasi does not hold
  if (rasi <= PW.bands.weak) total = Math.min(total, rasi);
  total = round2(total);
  const B = PW.bands, Z = PW.zBands;
  const norm = NORMS && NORMS[topicKey] && !(opts && opts.raw) ? NORMS[topicKey] : null;
  const z = norm ? round2((total - norm.mean) / (norm.sd || 1)) : null;
  let band, promised;
  if (topic.polarity === "adverse") {
    if (norm) band = z <= -Z.strong ? "HIGH vulnerability" : z <= -Z.promised ? "MODERATE vulnerability" : z <= -Z.weak ? "LOW vulnerability" : "PROTECTED";
    else band = -total >= -B.weak ? "HIGH vulnerability" : -total >= B.promised ? "MODERATE vulnerability" : -total >= -B.strong ? "LOW vulnerability" : "PROTECTED";
    promised = band !== "PROTECTED";
  } else {
    if (norm) band = z >= Z.strong ? "STRONG promise" : z >= Z.promised ? "PROMISED" : z > Z.weak ? "WEAK promise, delayed or partial" : "DENIED or heavily obstructed";
    else band = total >= B.strong ? "STRONG promise" : total >= B.promised ? "PROMISED" : total > B.weak ? "WEAK promise, delayed or partial" : "DENIED or heavily obstructed";
    promised = band.indexOf("DENIED") < 0;
  }
  return { topicKey, topic, houses, fromLagna, fromMoon, karakas, varga: vg, yogas, badhaka: [badL, badM], catalyst,
    scores: { lagna: round2(Ls), moon: round2(Ms), karaka: round2(Ks), yogas: round2(Ys), varga: vg.total, rasi: round2(rasi), total, z, norm },
    band, promised };
}

// ---- longevity band, Advanced Principles chapters 16 and 17 --------------------------------------
// Broad band only. The author herself says the method is not meant to give the date of death.
function longevityBand(ctx) {
  const P = ctx.P, Lg = ctx.lagna;
  const l1 = SIGN_LORD[Lg], l8 = SIGN_LORD[signAt(Lg, 8)];
  const H = n => houseFrom(P[n].sign, Lg);
  const out = [];
  const add = (t, v) => out.push(item("GDV.L1", t, v));
  if (P[l1].sign === Lg || K.aspects(l1, P[l1].sign, Lg)) add("Lagna lord occupies or aspects the Lagna, the prime factor for long life", 2);
  else if (isIn(H(l1), [1, 4, 5, 7, 9, 10])) add("Lagna lord in a Kendra or trine without aspecting the Lagna, long life a little less", 1);
  if (H(l1) === 8) add("Lagna lord in the 8th strengthens the Ayurbhava", 1);
  if (H(l1) === 12) add("Lagna lord in the 12th, the Kshayasthana, weakens longevity", -1);
  if (H(l1) === 6) add("Lagna lord in the 6th, an Upachaya, limit is middle life", -0.5);
  const mh = H("Moon");
  const moonAffl = K.occupants(ctx, P.Moon.sign).some(n => n !== "Moon" && K.naturalNature(ctx, n) < 0);
  if (mh === 8) add("Moon in the 8th gives short life by itself", -2);
  else if (mh === 7) add("Moon in the 7th does not help longevity", -0.75);
  else if (isIn(mh, [1, 4, 10, 5, 9]) && !moonAffl) add("Moon in a Kendra or trine and free of affliction", 1.5);
  else if (isIn(mh, DUSTHANA)) add("Moon in a Dusthana", -1);
  const kendraSigns = [1, 4, 7, 10].map(h => signAt(Lg, h));
  const malK = NINE.filter(n => isIn(P[n].sign, kendraSigns) && K.naturalNature(ctx, n) < 0 && n !== l1);
  const benK = NINE.filter(n => isIn(P[n].sign, kendraSigns) && K.naturalNature(ctx, n) > 0);
  if (malK.length) add("malefics in Kendras, " + malK.join(" and ") + ", reduce life", -0.75 * malK.length);
  if (benK.length) add("benefics in Kendras, " + benK.join(" and ") + ", stretch life", 0.5 * benK.length);
  if (l8 !== l1) {
    if (H(l8) === 7 || H(l8) === 12) add("8th lord in the " + ord(H(l8)) + ", the 12th from the 8th or the Kshayasthana, reduces longevity", -1);
    if (H(l8) === 1) add("8th lord in the Lagna works against longevity", -1);
    if ((ctx.shadbala[l8] || 0) > (ctx.shadbala[l1] || 0) && isIn(H(l8), [1, 4, 7, 10])) add("8th lord in a Kendra and stronger than the Lagna lord shortens life", -1);
  }
  const score = round2(sum(out.map(x => x.v)));
  // read against the population of charts, as the raw sum is not centred, see tools/calibrate.js
  const nm = NORMS && NORMS._longevityBand;
  const z = nm ? round2((score - nm.mean) / (nm.sd || 1)) : null;
  let tier = nm ? (z >= 0.5 ? 2 : z >= -1 ? 1 : 0) : (score >= 2.5 ? 2 : score >= 0 ? 1 : 0);
  const age = ctx.ageAt(ctx.asOf);
  let note = "";
  if (tier === 0 && age >= 32) { tier = 1; note = ", the native has already crossed 32, so the Alpayu tendency is read as past and the band is lifted"; }
  if (tier === 1 && age >= 75) { tier = 2; note = ", the native has already crossed 75"; }
  const band = ["Alpayu tendency, protective care and remedies advised", "Madhyayu range, 32 to 75 years", "Purnayu range, 75 years and more"][tier] + note;
  return { items: out, score, z, band };
}

module.exports = { evalBhava, evalKaraka, evalVarga, topicYogas, assessPromise, longevityBand };
