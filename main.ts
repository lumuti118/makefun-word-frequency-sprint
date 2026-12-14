import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

function main(): void {
  const names = readdirSync('/input');
  let id = '';
  for (let k = 0; k < names.length; k++) {
    const nm = names[k];
    if (nm.endsWith('.in')) { id = nm.slice(0, -3); break; }
  }
  const raw = readFileSync('/input/' + id + '.in');
  const n = raw.length;
  // Copy with a trailing space sentinel so the word loop needs no
  // end-of-input check; the copy is a native memcpy.
  const buf = Buffer.allocUnsafe(n + 1);
  raw.copy(buf);
  buf[n] = 32;
  const b = new Uint8Array(buf.buffer, buf.byteOffset, n + 1);

  // Table sized from input bytes, grown by rehashing if distinct words
  // ever pass half the capacity, so it can never fill up. Starting
  // smaller than the worst case keeps the working set in cache.
  // `occupied` lists the filled slots so the final passes walk the
  // distinct words instead of the whole table.
  let cap = 1024;
  while (cap < 262144 && cap * 24 < n) cap <<= 1;
  let mask = cap - 1;
  let hashes = new Int32Array(cap);
  let starts = new Int32Array(cap);
  let lens = new Int32Array(cap);
  let counts = new Int32Array(cap);
  let occupied = new Int32Array(cap);
  let distinct = 0;

  let i = 0;
  while (i < n) {
    let c = b[i];
    if (c < 97) { i++; continue; } // whitespace; letters are a-z (97-122)
    const start = i;
    // Base-31 hash, digits 1-26. For words of up to 6 letters the value
    // stays positive and is a unique base-31 numeral across all lengths
    // up to 6, so an equal stored hash alone proves the words identical.
    // Longer words wrap modulo 2^32, get the sign bit forced on (so they
    // can never equal a short word's hash), and always get a full byte
    // comparison below, so crafted hash collisions can never merge two
    // different words. An empty slot is counts[idx] === 0.
    let h = 0;
    do {
      h = ((h << 5) - h + c - 96) | 0;
      c = b[++i];
    } while (c >= 97);
    const len = i - start;
    const stored = len <= 6 ? h : (h | -2147483648);
    let idx = (stored ^ (stored >>> 15)) & mask;
    for (;;) {
      const ct = counts[idx];
      if (ct === 0) {
        hashes[idx] = stored;
        starts[idx] = start;
        lens[idx] = len;
        counts[idx] = 1;
        occupied[distinct++] = idx;
        if (distinct * 2 > cap) {
          cap <<= 1;
          mask = cap - 1;
          const nh = new Int32Array(cap);
          const ns = new Int32Array(cap);
          const nl = new Int32Array(cap);
          const nc = new Int32Array(cap);
          for (let k = 0; k < distinct; k++) {
            const os = occupied[k];
            const hh = hashes[os];
            let ni = (hh ^ (hh >>> 15)) & mask;
            while (nc[ni] !== 0) ni = (ni + 1) & mask;
            nh[ni] = hh;
            ns[ni] = starts[os];
            nl[ni] = lens[os];
            nc[ni] = counts[os];
            occupied[k] = ni;
          }
          hashes = nh; starts = ns; lens = nl; counts = nc;
          if (occupied.length < cap) {
            const no = new Int32Array(cap);
            no.set(occupied.subarray(0, distinct));
            occupied = no;
          }
        }
        break;
      }
      if (hashes[idx] === stored) {
        if (len <= 6) { counts[idx] = ct + 1; break; }
        if (lens[idx] === len) {
          const s2 = starts[idx];
          let same: boolean;
          if (len >= 24) {
            // Native memcmp wins on long shared prefixes.
            same = buf.compare(buf, s2, s2 + len, start, start + len) === 0;
          } else {
            let j = 0;
            while (j < len && b[start + j] === b[s2 + j]) j++;
            same = j === len;
          }
          if (same) { counts[idx] = ct + 1; break; }
        }
      }
      idx = (idx + 1) & mask;
    }
  }

  // Lexicographic compare of two table slots over the raw bytes;
  // a strict prefix sorts before the longer word.
  const lexCmp = (x: number, y: number): number => {
    const la = lens[x];
    const lb = lens[y];
    const m = la < lb ? la : lb;
    const sa = starts[x];
    const sb = starts[y];
    for (let j = 0; j < m; j++) {
      const d = b[sa + j] - b[sb + j];
      if (d !== 0) return d;
    }
    return la - lb;
  };

  if (distinct === 0) {
    writeFileSync('/output/' + id + '.out', '');
    return;
  }
  let maxCount = 0;
  for (let k = 0; k < distinct; k++) {
    const ct = counts[occupied[k]];
    if (ct > maxCount) maxCount = ct;
  }

  let chosen: number[];
  if (distinct <= 10) {
    chosen = Array.from(occupied.subarray(0, distinct));
    chosen.sort((a, b) => counts[b] - counts[a] || lexCmp(a, b));
  } else {
    // Histogram of counts to find the 10th-place threshold count.
    const hist = new Int32Array(maxCount + 1);
    for (let k = 0; k < distinct; k++) hist[counts[occupied[k]]]++;
    let need = 10;
    let thresh = 1;
    for (let ct = maxCount; ct >= 1; ct--) {
      if (hist[ct] >= need) { thresh = ct; break; }
      need -= hist[ct];
    }
    // Slots above the threshold are in for sure (fewer than 10 of them).
    // From the threshold ties keep only the lexicographically smallest
    // `need` slots, in a tiny sorted array, so a huge tie group costs
    // one comparison per word instead of a full sort.
    const definite: number[] = [];
    const tied: number[] = [];
    for (let k = 0; k < distinct; k++) {
      const s = occupied[k];
      const ct = counts[s];
      if (ct > thresh) {
        definite.push(s);
      } else if (ct === thresh) {
        if (tied.length < need) {
          let p = tied.length;
          tied.push(s);
          while (p > 0 && lexCmp(tied[p], tied[p - 1]) < 0) {
            const t = tied[p]; tied[p] = tied[p - 1]; tied[p - 1] = t; p--;
          }
        } else if (lexCmp(s, tied[tied.length - 1]) < 0) {
          let p = tied.length - 1;
          tied[p] = s;
          while (p > 0 && lexCmp(tied[p], tied[p - 1]) < 0) {
            const t = tied[p]; tied[p] = tied[p - 1]; tied[p - 1] = t; p--;
          }
        }
      }
    }
    definite.sort((a, b) => counts[b] - counts[a] || lexCmp(a, b));
    chosen = definite.concat(tied);
  }

  let out = '';
  for (let k = 0; k < chosen.length; k++) {
    const s = chosen[k];
    out += buf.toString('latin1', starts[s], starts[s] + lens[s]) +
      ' ' + counts[s] + '\n';
  }
  writeFileSync('/output/' + id + '.out', out);
}

main();
