#!/usr/bin/env node
/*
 * Backtest on the author's own dated cases. For each case it reports whether the engine Dasa and Bhukti at
 * the event date match the book, the promise band, and the rank of the window holding the event among all
 * windows the engine scored for the topic. It also checks Badhaka on her three worked charts.
 * Nothing here changes a weight. Run: node gdv_engine/tools/backtest.js [--ayanamsa lahiri]
 */
"use strict";
const K = require("./core");
const G = require("./gdv");
const data = K.readJson("../cases/book_cases.json");
const ai = process.argv.indexOf("--ayanamsa");
const ayanamsa = ai > 0 ? process.argv[ai + 1] : "raman";
let dasaOk = 0, top1 = 0, top3 = 0, n = 0;
console.log("GDV ENGINE BACKTEST on the author's dated cases, ayanamsa " + ayanamsa);
data.cases.forEach(c => {
  const cfg = Object.assign({}, c, { ayanamsa, asOf: "2026-12-03", mode: "topic" });
  const res = G.run(cfg);
  const R = res.topic, ctx = res.ctx;
  const ev = K.parseDay(c.event);
  const st = ctx.VC.findDashaStack(ctx.C.vimshottari.timeline, ev);
  const match = st[0].lord === c.book[0] && st[1].lord === c.book[1];
  const idx = R.ranked.findIndex(r => r.s <= ev && r.e >= ev);
  n++; if (match) dasaOk++; if (idx === 0) top1++; if (idx >= 0 && idx < 3) top3++;
  console.log(c.id + " event " + K.fmtDate(ev) + ", book " + c.book.join(" ") + ", engine " + st[0].lord + " " + st[1].lord + (match ? " MATCH" : " differs") +
    ". Promise " + R.promise.band + " z " + K.fmtNum(R.promise.scores.z) + ". Event window rank " + (idx >= 0 ? idx + 1 : "not scored") + " of " + R.ranked.length +
    (R.best ? ". Engine first choice " + R.best.md + " " + R.best.ad + " " + K.fmtDate(R.best.s) + " to " + K.fmtDate(R.best.e) + ", peak " + K.fmtMonth(R.verdict.peak) : "") + (c.dataNote ? ". Note " + c.dataNote : ""));
});
console.log("Summary Dasa match " + dasaOk + " of " + n + ", event in first window " + top1 + " of " + n + ", event in top three " + top3 + " of " + n);
let bOk = 0;
data.badhaka.forEach(b => {
  const ctx = K.makeContext(Object.assign({}, b, { ayanamsa }));
  const L = K.badhaka(ctx, ctx.lagnaLon, ctx.lagna, "Lagna").planets.map(p => p.name);
  const M = K.badhaka(ctx, ctx.P.Moon.lon, ctx.moon, "Moon").planets.map(p => p.name);
  const okL = b.subset ? b.fromLagna.every(x => L.indexOf(x) >= 0) : JSON.stringify(L) === JSON.stringify(b.fromLagna);
  const okM = !b.fromMoon || JSON.stringify(M) === JSON.stringify(b.fromMoon);
  const okS = K.SIGNS[ctx.lagna] === b.lagnaSign;
  if (okL && okM && okS) bOk++;
  console.log(b.id + " Lagna " + K.SIGNS[ctx.lagna] + (okS ? "" : " expected " + b.lagnaSign) + ", Badhaka from Lagna " + (L.join(" ") || "none") + (okL ? (b.subset && L.length > b.fromLagna.length ? " MATCH on the planet the author names, " + L.filter(x => b.fromLagna.indexOf(x) < 0).join(" ") + " added through Mandi which she does not state" : " MATCH") : " expected " + (b.fromLagna.join(" ") || "none")) + ", from Moon " + (M.join(" ") || "none") + (okM ? (b.fromMoon ? " MATCH" : "") : " expected " + (b.fromMoon.join(" ") || "none")));
});
console.log("Badhaka checks " + bOk + " of " + data.badhaka.length);
