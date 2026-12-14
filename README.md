# Fastest Top-10 Word Frequency Sprint in Node

![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/lumuti118/makefun-word-frequency-sprint/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/lumuti118/makefun-word-frequency-sprint/reward.svg)

Byte-level open-addressing hash table over the raw input Buffer: one
Int32Array slot per word (hash, start, len, count), base-33 hash that is
injective for words up to 6 letters, full byte comparison on every
longer hash match so crafted collisions never merge distinct words.
Top 10 by count desc, then lexicographic asc, via a count histogram
threshold. Bounty: https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636
