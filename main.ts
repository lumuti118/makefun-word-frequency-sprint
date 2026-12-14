import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

// Byte-level open-addressing hash table over the raw input Buffer.
// Slot layout in one Int32Array (4 ints/slot): [hash, start, len, count].
// count === 0 marks an empty slot. Strings are extracted only for the
// final top-10 words.
//
// Hash: h = h*33 + (byte & 31), where byte&31 maps 'a'..'z' to 1..26.
// Digits are < 33, so for words of length <= 6 the hash is an injective
// base-33 encoding of the word itself: hash+len equality is then exact
// identity and no byte comparison is needed. For longer words every
// byte still feeds the hash (33 is odd, so no byte's contribution ever
// vanishes mod 2^32), and a hash+len match is always confirmed by a
// full byte-by-byte comparison, so crafted hash collisions (including
// a word like "constructor") can never merge distinct words.
// Bucket index: Fibonacci hashing (high bits of h * 2^32/phi), which
// spreads both low-bit (last letters) and high-bit (first letters)
// differences. Linear probing.

const name = readdirSync('/input')[0];
const buf = readFileSync('/input/' + name);
const n = buf.length;

// Size for the expected distinct count (hidden max ~88k): load stays
// low, table stays cache-resident; grows (rehash) if ever exceeded.
let cap = 16384;
while (cap * 11 < n && cap < 262144) cap <<= 1;
let mask = cap - 1;
let shift = 32 - (31 - Math.clz32(cap));
let tab = new Int32Array(cap * 4);
const distinct = []; // slot indices, in first-occurrence order
let maxCount = 0;

function grow() {
  const old = tab;
  cap <<= 1;
  mask = cap - 1;
  shift--;
  tab = new Int32Array(cap * 4);
  for (let d = 0; d < distinct.length; d++) {
    const ob = distinct[d] << 2;
    let idx = Math.imul(old[ob], 2654435761) >>> shift;
    while (tab[(idx << 2) + 3] !== 0) idx = (idx + 1) & mask;
    const nb = idx << 2;
    tab[nb] = old[ob];
    tab[nb + 1] = old[ob + 1];
    tab[nb + 2] = old[ob + 2];
    tab[nb + 3] = old[ob + 3];
    distinct[d] = idx;
  }
}

// Full byte equality of buf[start..start+len) with buf[s2..s2+len).
// Last byte first: rejects suffix-differing long-prefix words at once.
function eqBytes(start, len, s2) {
  if (buf[start + len - 1] !== buf[s2 + len - 1]) return false;
  for (let k = 0; k < len - 1; k++) {
    if (buf[start + k] !== buf[s2 + k]) return false;
  }
  return true;
}

// Lexicographic byte order of two table slots; prefix word first.
function cmpSlots(a, b) {
  const ab = a << 2;
  const bb = b << 2;
  const as = tab[ab + 1];
  const bs = tab[bb + 1];
  const al = tab[ab + 2];
  const bl = tab[bb + 2];
  const m = al < bl ? al : bl;
  for (let k = 0; k < m; k++) {
    const d = buf[as + k] - buf[bs + k];
    if (d !== 0) return d;
  }
  return al - bl;
}

let i = 0;
while (i < n) {
  let b = buf[i];
  if (b <= 32) { i++; continue; } // space/tab/LF/CR are all <= 32; a-z are not
  const start = i;
  let h = 0;
  while (i < n) {
    b = buf[i];
    if (b <= 32) break;
    h = (h * 33 + (b & 31)) | 0;
    i++;
  }
  const len = i - start;
  let idx = Math.imul(h, 2654435761) >>> shift;
  for (;;) {
    const base = idx << 2;
    const c = tab[base + 3];
    if (c === 0) {
      tab[base] = h;
      tab[base + 1] = start;
      tab[base + 2] = len;
      tab[base + 3] = 1;
      distinct.push(idx);
      if (maxCount < 1) maxCount = 1;
      if (distinct.length > cap - (cap >> 2)) grow(); // load > 0.75
      break;
    }
    if (tab[base] === h && tab[base + 2] === len &&
        (len <= 6 || eqBytes(start, len, tab[base + 1]))) {
      const nc = c + 1;
      tab[base + 3] = nc;
      if (nc > maxCount) maxCount = nc;
      break;
    }
    idx = (idx + 1) & mask;
  }
}

// ---- Top 10: count desc, then lexicographic asc. ----
const D = distinct.length;
let top;
if (D <= 10) {
  top = distinct.slice();
} else {
  // Histogram of counts -> threshold count T of the 10th word.
  const hist = new Int32Array(maxCount + 1);
  for (let d = 0; d < D; d++) hist[tab[(distinct[d] << 2) + 3]]++;
  let greater = 0;
  let T = maxCount;
  while (greater + hist[T] < 10) { greater += hist[T]; T--; }
  const need = 10 - greater; // ties at T to take, lexicographically smallest
  top = [];
  const ties = []; // kept sorted ascending by word, length <= need
  for (let d = 0; d < D; d++) {
    const slot = distinct[d];
    const c = tab[(slot << 2) + 3];
    if (c > T) {
      top.push(slot);
    } else if (c === T) {
      if (ties.length < need) {
        let p = ties.length;
        while (p > 0 && cmpSlots(slot, ties[p - 1]) < 0) p--;
        ties.splice(p, 0, slot);
      } else if (cmpSlots(slot, ties[need - 1]) < 0) {
        let p = need - 1;
        while (p > 0 && cmpSlots(slot, ties[p - 1]) < 0) p--;
        ties.splice(p, 0, slot);
        ties.length = need;
      }
    }
  }
  for (let k = 0; k < ties.length; k++) top.push(ties[k]);
}
// Insertion sort the <=10 winners: count desc, word asc.
for (let a = 1; a < top.length; a++) {
  const slot = top[a];
  const c = tab[(slot << 2) + 3];
  let p = a - 1;
  while (p >= 0) {
    const pc = tab[(top[p] << 2) + 3];
    if (pc > c || (pc === c && cmpSlots(top[p], slot) < 0)) break;
    top[p + 1] = top[p];
    p--;
  }
  top[p + 1] = slot;
}

let out = '';
for (let k = 0; k < top.length; k++) {
  const base = top[k] << 2;
  out += buf.toString('latin1', tab[base + 1], tab[base + 1] + tab[base + 2]) +
    ' ' + tab[base + 3] + '\n';
}
const id = name.endsWith('.in') ? name.slice(0, -3) : name;
writeFileSync('/output/' + id + '.out', out);
