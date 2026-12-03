#!/usr/bin/env node
/*
 * Population norms for the promise score. A raw promise score has many small penalties and fewer rewards,
 * so its zero point is not neutral. This tool builds charts for a fixed pseudo random sample of births,
 * scores every topic, and writes the mean and the spread per topic to data/norms.json. The promise band
 * of a native is then read from where its score falls in that population. No book answer is used here,
 * so this is a norm, not a fit. Run it again after any change to the promise weights.
 *   node gdv_engine/tools/calibrate.js [count]
 */
"use strict";
const fs = require("fs");
const path = require("path");
const K = require("./core");
const PR = require("./promise");
const TOPICS = K.readJson("topics.json");
const N = Number(process.argv[2] || 1500);
let seed = 20261203;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const keys = Object.keys(TOPICS).filter(k => k[0] !== "_");
const acc = { _longevityBand: [] }; keys.forEach(k => { acc[k] = []; });
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const y = 1930 + Math.floor(rnd() * 80), mo = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const mins = Math.floor(rnd() * 1440);
  const cfg = { date: y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0"),
    time: String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0"),
    tz: 5.5, lat: 8 + rnd() * 24, lon: 70 + rnd() * 18, asOf: "2026-01-01" };
  const ctx = K.makeContext(cfg);
  keys.forEach(k => acc[k].push(PR.assessPromise(ctx, k, TOPICS[k], { raw: true }).scores.total));
  acc._longevityBand.push(PR.longevityBand(ctx).score);
}
const out = { _note: "Mean and standard deviation of the promise score per topic over " + N + " pseudo random births 1930 to 2009 across India, seed 20261203, ayanamsa raman. Written by tools/calibrate.js. Bands read z = (score minus mean) divided by sd.", count: N };
keys.concat(["_longevityBand"]).forEach(k => {
  const a = acc[k], m = a.reduce((x, y) => x + y, 0) / a.length;
  const sd = Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / (a.length - 1));
  const s = a.slice().sort((x, y) => x - y);
  out[k] = { mean: K.round2(m), sd: K.round2(sd), p10: K.round2(s[Math.floor(0.1 * N)]), p50: K.round2(s[Math.floor(0.5 * N)]), p90: K.round2(s[Math.floor(0.9 * N)]) };
});
fs.writeFileSync(path.join(__dirname, "..", "data", "norms.json"), JSON.stringify(out, null, 2) + "\n");
console.log("norms written for " + keys.length + " topics from " + N + " charts in " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
keys.concat(["_longevityBand"]).forEach(k => console.log(k.padEnd(16), JSON.stringify(out[k])));
