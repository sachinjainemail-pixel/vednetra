# GDV ENGINE

A predictive engine for the past, present and future events of a native, built on the published method of
Gayatri Devi Vasudev, the daughter of Dr B V Raman. Her rule is the order of the engine.

1. Promise. The Rasi chart must warrant the event. The Bhava is read from the Lagna and the Moon with equal
   weight, with its lord, occupants, aspects, the Dusthana tests, the Karaka, Kendradhipati Dosha, Badhaka as a
   catalyst only, and the divisional chart of the topic as an offshoot that can confirm but not create.
2. Dasa. Only Vimshottari. The Dasa and Bhukti lords that signify the topic are scored with her rules, for
   marriage her Rules I, II and III, the planet 7th from the Dasa lord, the Navamsa Lagna and 7th lords, the
   Atmakaraka and the Karakamsa, the 6 and 8 change of status, Dasa chidra and the rest.
3. Transit. Gochara is the trigger inside the Dasa window. Jupiter and Saturn on the Rasi, on the varga of the
   topic and on the Navamsa, Saturn from the Moon, Saturn over natal Saturn, the Mars and Saturn contact,
   eclipses, the 22nd Drekkana and 64th Navamsa, combust Jupiter and the Saturn transit that destroys a Bhava.
4. Time status. Every window is marked PAST, NOW or FUTURE against the as of date, which is today unless given.

## Run it

```
node gdv_engine/tools/gdv.js --file gdv_engine/examples/cl_marriage_m1.json
node gdv_engine/tools/gdv.js --file gdv_engine/examples/aih_c1_life.json --mode life
node gdv_engine/tools/gdv.js --file <native.json> --topic career --mode all --out report.txt
node gdv_engine/tools/gdv.js --file <native.json> --json
```

No install is needed. Charts, Navamsa and other vargas, Vimshottari to the Sookshma level and all transits
come from the VedNetra core in this repository through `tools/vednetra_loader.js`. Gulika and Mandi are
computed inside the engine by the Prasna Marga ghatika table, with a birth after midnight and before sunrise
counted in the previous night, as the author's Badhaka example needs.

Copy `examples/new_native_template.json` for a new native. Fields: name, gender, date YYYY-MM-DD, time HH:MM,
tz in hours, lat, lon, place, topic, mode, options, asOf, fromISO and toISO, ayanamsa.

Modes

* `topic` one question with promise, Dasa windows ranked, transit peak, Antara refinement, time status and
  one final answer. With options it chooses one, by date range or Yes and No.
* `life` every Bhukti from birth to about 40 years ahead, with its quality and the event themes it activates
  and their transit peak month.
* `present` the running Dasa, Bhukti and Antara, Saturn and Jupiter from the Moon, Sade Sati, Ashtama Sani,
  Chandrashtama, combust Jupiter, Dasa chidra and eclipses within six months.
* `all` present and life, plus the topic if one is given.

Topics, in `data/topics.json`: marriage, children, career, education, property, vehicle, wealth, foreign,
siblings, father, mother, spirituality, and the adverse readings health, litigation, marital_discord, loss and
longevity. Longevity is given only as a broad band, Alpayu, Madhyayu or Purnayu. The author does not time death
and neither does the engine.

## Files

* `tools/core.js` chart context, dignity with Neechabhanga, functional nature, Kendradhipati, Badhaka,
  Gulika and Mandi, sensitive points, transit cache.
* `tools/promise.js` the promise and the longevity band.
* `tools/dasa.js` significators, Dasa and Bhukti scoring.
* `tools/transit.js` transit sampling, eclipses.
* `tools/gdv.js` the command line, the report and the JSON output.
* `tools/calibrate.js` population norms for the promise score, written to `data/norms.json`.
* `tools/backtest.js` the author's own dated cases in `cases/book_cases.json`.
* `tests/gdv_selftest.js` unit checks.
* `data/weights.json` every weight, `data/rules.json` the rule register with book citations.
* `METHOD.md` the method step by step, `STATUS.md` what is built, tested and pending.

## Checks

```
node gdv_engine/tests/gdv_selftest.js
node gdv_engine/tools/backtest.js
```

The backtest and its honest limits are in `STATUS.md`. Do not change the weights to fit a backtest without the
owner's go ahead.
