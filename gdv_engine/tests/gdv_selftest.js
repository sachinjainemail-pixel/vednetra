#!/usr/bin/env node
// Self test of the GDV ENGINE. Run: node gdv_engine/tests/gdv_selftest.js
"use strict";
const K = require("../tools/core");
const PR = require("../tools/promise");
const TR = require("../tools/transit");
const G = require("../tools/gdv");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };

// house arithmetic
ok(K.houseFrom(0, 0) === 1 && K.houseFrom(11, 0) === 12 && K.houseFrom(0, 11) === 2, "houseFrom");
ok(K.signAt(10, 7) === 4, "signAt");

// Kendradhipati Dosha table, Advanced Principles ch 3, Gemini Lagna Jupiter owns 7 and 10
const gem = K.makeContext({ date: "1990-06-21", time: "06:00", tz: 5.5, lat: 13.08, lon: 80.27 });
if (K.SIGNS[gem.lagna] === "Gemini") {
  const kd = K.kendradhipati(gem, "Jupiter");
  ok(kd.houses && kd.houses.indexOf(7) >= 0 && kd.houses.indexOf(10) >= 0, "Kendradhipati Gemini Jupiter owns 7 and 10");
}

// Badhaka on the author's three worked charts, Advanced Principles ch 1
const b1 = K.makeContext({ date: "1935-05-15", time: "01:40", tz: 5.5, lat: 12.3, lon: 76.6167 });
ok(K.SIGNS[b1.lagna] === "Aquarius", "AP chart 1 Lagna Aquarius");
ok(K.SIGNS[b1.mandi.sign] === "Scorpio", "AP chart 1 Mandi in Scorpio as the author states, birth after midnight belongs to the previous night");
ok(K.badhaka(b1, b1.lagnaLon, b1.lagna, "L").planets.length === 0, "AP chart 1 no Badhaka from Lagna");
ok(K.badhaka(b1, b1.P.Moon.lon, b1.moon, "M").planets.length === 0, "AP chart 1 no Badhaka from Moon");
ok(K.badhaka(b1, b1.lagnaLon, b1.lagna, "L").kharesha === "Saturn", "AP chart 1 Kharesha Saturn");
const b2 = K.makeContext({ date: "1960-09-09", time: "19:15", tz: 5.5, lat: 18.9333, lon: 72.85 });
ok(K.badhaka(b2, b2.lagnaLon, b2.lagna, "L").planets.map(p => p.name).join() === "Mercury", "AP chart 2 Mercury Badhaka");
const b3 = K.makeContext({ date: "1883-05-28", time: "21:25", tz: 4.9256, lat: 18.3833, lon: 73.8833 });
ok(K.badhaka(b3, b3.lagnaLon, b3.lagna, "L").planets.some(p => p.name === "Mercury"), "AP chart 3 Savarkar Mercury Badhaka");
ok(K.badhaka(b3, b3.lagnaLon, b3.lagna, "L").kharesha === "Jupiter", "AP chart 3 Kharesha Jupiter");

// Dasa balance with Raman ayanamsa, CL marriage Chart 3, Venus balance 2y 4m 7d, so Venus ends about 1 Feb 1948
const m3 = K.makeContext({ date: "1945-09-25", time: "07:23", tz: 5.5, lat: 13.0833, lon: 80.3 });
const v = m3.C.vimshottari.timeline[0];
ok(v.lord === "Venus" && Math.abs(v.end - K.parseDay("1948-02-01")) < 60 * K.DAY, "CL Chart 3 Venus balance within 60 days of the book");

// Neechabhanga, CL marriage Chart 1, Mercury debilitated in Pisces with Jupiter in a Kendra from the Moon
const m1 = K.makeContext({ date: "1965-04-26", time: "05:05", tz: 5.5, lat: 10.9333, lon: 79.7667 });
ok(/Neechabhanga/.test(K.dignityIn(m1, "Mercury").label), "Neechabhanga for Mercury in CL Chart 1");

// eclipses, 8 April 2024 solar and 25 March 2024 lunar
const ecl = TR.findEclipses(m1, K.parseDay("2024-03-01"), K.parseDay("2024-04-30"));
ok(ecl.some(e => e.kind === "solar" && Math.abs(e.date - K.parseDay("2024-04-08")) < 2 * K.DAY), "solar eclipse 8 Apr 2024");
ok(ecl.some(e => e.kind === "lunar" && Math.abs(e.date - K.parseDay("2024-03-25")) < 2 * K.DAY), "lunar eclipse 25 Mar 2024");

// the marriage timing of CL Chart 1 falls in the engine's first window
const r = G.run({ date: "1965-04-26", time: "05:05", tz: 5.5, lat: 10.9333, lon: 79.7667, topic: "marriage", asOf: "2026-12-03" });
ok(r.topic.best.md === "Jupiter" && r.topic.best.ad === "Mercury", "CL Chart 1 marriage window Jupiter Mercury");

// longevity is never timed
const lg = G.run({ date: "1965-04-26", time: "05:05", tz: 5.5, lat: 10.9333, lon: 79.7667, topic: "longevity", asOf: "2026-12-03" });
ok(lg.topic.verdict.peak === null && /no date of death/.test(lg.topic.verdict.answer), "longevity gives a band only");

// report uses none of the owner's barred characters
const all = G.reportText(G.run({ date: "1965-04-26", time: "05:05", tz: 5.5, lat: 10.9333, lon: 79.7667, topic: "marriage", mode: "all", asOf: "2026-12-03" }));
const bad = all.match(/[()!;:—“”\/‘\-#*~]/g);
ok(!bad, "report has no barred characters, found " + (bad ? Array.from(new Set(bad)).join(" ") : ""));

// every rule id used by the code is in the register
const fs = require("fs"), path = require("path");
const reg = K.readJson("rules.json").rules;
const src = fs.readdirSync(path.join(__dirname, "..", "tools")).map(f => fs.readFileSync(path.join(__dirname, "..", "tools", f), "utf8")).join(" ");
const missing = Array.from(new Set(src.match(/GDV\.[A-Z]+[0-9]+/g))).filter(x => !reg[x]);
ok(!missing.length, "rule ids missing from rules.json " + missing.join(" "));

console.log("GDV selftest " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
