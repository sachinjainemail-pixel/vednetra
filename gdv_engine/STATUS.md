# GDV ENGINE STATUS

As of 3 Dec 2026, round 1.

## Built

* Promise for 17 topics with Lagna and Moon reading, Karaka, Dusthana rules, Kendradhipati, Badhaka by the
  Jataka Parijata definition, Neechabhanga, topic combinations from the books and the topic varga.
* Population norms for the promise score, 2,000 pseudo random births, `data/norms.json`.
* Vimshottari significators and Dasa Bhukti scoring with the author's marriage Rules I, II and III and her
  Navamsa Bhukti clues.
* Transit trigger with Jupiter, Saturn, Mars and the nodes on the Rasi, the topic varga and the Navamsa,
  Moon based Gochara, eclipses, sensitive points and Raman's Bhava destruction rule.
* Topic, life, present and all modes, options, text and JSON output, Hindi one liner.
* Rule register with 65 ids, all cited to a book.
* Prasna Marga Gulika and Mandi with the correct night for births after midnight.

## Tests

`node gdv_engine/tests/gdv_selftest.js` 19 of 19 pass.

`node gdv_engine/tools/backtest.js`, seven marriages dated in her books and three Badhaka charts.

* Badhaka 3 of 3. Chart 1 none from Lagna or Moon, Chart 2 Mercury, Savarkar Mercury. For Savarkar the engine
  also lists Jupiter through Mandi, which the author does not discuss.
* Dasa and Bhukti at the event date match the book in 5 of 7 with Raman ayanamsa, 1 of 7 with Lahiri.
  CL.M3 is a few weeks off, Mars Mercury against her Mars Ketu. CL.M4 cannot match, the printed birth time
  puts the Moon in a Saturn star while she states a Mercury balance.
* The event window ranks first in 2 of 7 and in the top three in 4 of 7. CL.M2 fails, the Lagna falls 0.2
  degree into Pisces against her Aquarius, so Rahu is not in the 7th and the promise reads DENIED. This is a
  false negative on a cusp chart.
* Seven cases are too few to claim an accuracy rate. The weights were not tuned to these results. Two rules
  were added because her text states them, Neechabhanga and the Navamsa Bhukti clues of AIH.

## Pending

* More dated cases from the books for career, children, health and foreign travel.
* Birth time sensitivity, a run at plus and minus a few minutes to flag cusp charts like CL.M2.
* Ashtakavarga is not used, the author uses it little in these books.
* The owner's go ahead is needed before any weight is tuned to a backtest.
