# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/lumuti118/makefun-word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/lumuti118/makefun-word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Byte-level open-addressing hash table over the raw input Buffer, with
parallel Int32Arrays for hash, start, length and count plus a list of
occupied slots. A base-31 hash (digits 1-26) is injective for words up
to 6 letters, so short words need no byte comparison; longer words get
the sign bit forced on and a full byte comparison on every hash match
(native memcmp from 24 letters up), so crafted hash collisions never
merge distinct words. The table starts small for cache locality and
rehashes if distinct words pass half its capacity. Top 10 by count
desc, then lexicographic asc, via a count histogram threshold that
keeps only the lexicographically smallest tied words.
Bounty: https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636
