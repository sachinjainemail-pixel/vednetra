# GDV ENGINE METHOD

The engine follows the order the author teaches in Clues to Interpreting Charts, Advanced Principles of
Prediction, The Art of Prediction in Astrology, The Art of Interpreting Horoscopes, the Father Daughter
Conversations and her Modern Astrology articles. Rule ids refer to `data/rules.json`.

## Settings

* Raman ayanamsa by default, the author's school. Her stated Dasa balances reproduce with it, for example
  Clues marriage Chart 3, Venus balance 2 years 4 months 7 days. Lahiri on request with `"ayanamsa": "lahiri"`.
* Whole sign houses, Graha Drishti with the special aspects of Mars, Jupiter and Saturn, nodes 7th only.
* Natural nature GDV.N0. Jupiter, Venus, a waxing Moon and an unafflicted Mercury are benefics.
* Gulika and Mandi by Prasna Marga, the Hindu day from sunrise to sunrise.

## Step 1 Promise

For each house of the topic, from the Lagna and from the Moon with equal weight GDV.R1:

1. Occupants by nature, dignity and functional role GDV.V2, the Lagna lord in the house promotes it.
2. Aspects from the Rasi GDV.R3.
3. The lord: Kendra or trine, Dusthana, 6, 8 or 12 from its own house, dignity with Neechabhanga, combust,
   company GDV.D1, GDV.D2.
4. Malefics and benefics 6, 8 and 12 from the house GDV.D3, Papakartari and Shubhakartari GDV.D5.
5. Harsha, Sarala and Vimala, the named Dusthana yogas, the 8th lord as the worst Dusthana lord GDV.D6 to D8.

Then the Karaka judged as a Lagna GDV.D4, the topic's own combinations from the books GDV.M, P, E, H, F, FT,
C, HL, LT, N, the Badhaka from Lagna and Moon as a catalyst only when the Rasi is already afflicted GDV.B1,
B2, and the varga of the topic, D9 for marriage, D10 for career and so on, capped so that it cannot create a
promise the Rasi denies GDV.R2.

The raw score is read against the population of charts, `data/norms.json`, built from 2,000 pseudo random
births by `tools/calibrate.js`. This removes the bias of the many small penalties. Bands for a gain: STRONG at
z 0.67 and above, PROMISED from minus 0.5, WEAK above minus 1.5, else DENIED or heavily obstructed. For an
adverse topic the same cut offs give HIGH, MODERATE, LOW vulnerability or PROTECTED.

## Step 2 Dasa

Only Vimshottari GDV.V1. Significators are weighted per topic. For marriage, Rule I the planet in, aspecting
or owning the 7th, Rule II A the stronger of the Rasi and Navamsa dispositors of the 7th lord, Rule II B the
stronger of Venus and Moon, Rule III the dispositor of the 2nd lord, the planet with the 7th lord, the 9th
and 10th lords GDV.M4. Nodes reflect the planet they join or their dispositor GDV.N1.

Each Dasa and Bhukti pair in the age range of the topic is scored with: the significance of both lords, their
functional and natural nature, Kendradhipati in Dasa or Bhukti GDV.K3, Badhaka Dasa GDV.B3, Dasa chidra
GDV.V3, mutual 6 and 8 GDV.V4, mutual 2 and 12 GDV.V5, Venus and Jupiter mutual periods GDV.V7, the
Atmakaraka and Lagna lord Bhuktis for career GDV.V6, and for marriage the planet 7th from the Dasa lord
GDV.M4, the Navamsa Lagna and 7th lords GDV.M5, the Atmakaraka and the Karakamsa GDV.M7, and 6 and 8 as a
change of status GDV.V4. Delay factors from Saturn are read first for marriage and children.

## Step 3 Transit

Every Dasa window is sampled every 10 days. Jupiter on the house, its lord, the Karaka, the varga Lagna and
Moon, and the Dasa lords GDV.T2, T11, T12. Saturn from the Moon, Sade Sati, Ashtama Sani GDV.T4, Saturn on
natal Saturn GDV.T5, Mars and Saturn contact GDV.T6, eclipses on sensitive points GDV.T7, the 22nd Drekkana
and the 64th Navamsa GDV.T8, combust Jupiter GDV.T9, and the Saturn transit over the sign of the 8th or 12th
lord from the house GDV.T10. Window score is 0.7 of the best sample plus 0.3 of the mean. The best window is
then refined to the Antara.

## Step 4 Time status and answer

The window with the highest Dasa plus transit score is the answer, with the month of the transit peak. It is
marked PAST, NOW or FUTURE against the as of date. When it is past the next future window is also named.
Options are chosen by the transit peak for date ranges and by promise and timing for Yes and No. The report
ends with a summary, the final answer and a one line Hindi summary.

## What the engine does not do

* It does not time death, GDV.L1.
* It does not combine Dasa systems, GDV.V1.
* It does not let a varga or a transit create an event the Rasi does not promise, GDV.R2 and GDV.T1.
