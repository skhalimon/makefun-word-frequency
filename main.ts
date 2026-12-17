// Fastest Top-10 Word Frequency Sprint in Node.
// Input: lowercase ASCII words (a-z) separated by whitespace.
// Grader mode: read every /input/<id>.in, write /output/<id>.out.
// Stdin mode (no /input): read stdin, write stdout.
// Output: top 10 words, "<word> <count>" per line,
// count descending, then word lexicographically ascending.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

function top10(buf: Buffer): string {
  const n = buf.length;
  // Open-addressing hash table over byte slices of buf (no string allocs
  // per token). Capacity grows with input size, power of two.
  let cap = 1024;
  while (cap < n / 64 && cap < 1 << 20) cap <<= 1;
  let mask = cap - 1;
  let starts = new Int32Array(cap).fill(-1);
  let lens = new Int32Array(cap);
  let counts = new Int32Array(cap);
  let hashes = new Int32Array(cap);
  let distinct = 0;

  const grow = () => {
    const oS = starts, oL = lens, oC = counts, oH = hashes;
    cap <<= 1; mask = cap - 1;
    starts = new Int32Array(cap).fill(-1);
    lens = new Int32Array(cap);
    counts = new Int32Array(cap);
    hashes = new Int32Array(cap);
    for (let i = 0; i < oS.length; i++) {
      if (oS[i] < 0) continue;
      let j = oH[i] & mask;
      while (starts[j] >= 0) j = (j + 1) & mask;
      starts[j] = oS[i]; lens[j] = oL[i]; counts[j] = oC[i]; hashes[j] = oH[i];
    }
  };

  let i = 0;
  while (i < n) {
    // skip whitespace (space, \n, \t, \r, \v, \f)
    let c = buf[i];
    if (c <= 32) { i++; continue; }
    const start = i;
    let h = 2166136261 | 0;
    while (i < n && buf[i] > 32) {
      h = Math.imul(h ^ buf[i], 16777619);
      i++;
    }
    const len = i - start;
    if (distinct * 2 >= cap) grow();
    let j = h & mask;
    for (;;) {
      const s = starts[j];
      if (s < 0) {
        starts[j] = start; lens[j] = len; counts[j] = 1; hashes[j] = h;
        distinct++;
        break;
      }
      if (hashes[j] === h && lens[j] === len) {
        let eq = true;
        for (let k = 0; k < len; k++) {
          if (buf[s + k] !== buf[start + k]) { eq = false; break; }
        }
        if (eq) { counts[j]++; break; }
      }
      j = (j + 1) & mask;
    }
  }

  // Select top 10: count desc, word asc (byte compare).
  const top: number[] = []; // table indices, kept sorted best-first
  const better = (a: number, b: number): boolean => {
    if (counts[a] !== counts[b]) return counts[a] > counts[b];
    const la = lens[a], lb = lens[b], m = la < lb ? la : lb;
    for (let k = 0; k < m; k++) {
      const d = buf[starts[a] + k] - buf[starts[b] + k];
      if (d !== 0) return d < 0;
    }
    return la < lb;
  };
  for (let j = 0; j < cap; j++) {
    if (starts[j] < 0) continue;
    if (top.length === 10 && !better(j, top[9])) continue;
    let p = top.length < 10 ? top.length : 9;
    while (p > 0 && better(j, top[p - 1])) p--;
    top.splice(p, 0, j);
    if (top.length > 10) top.length = 10;
  }

  let out = "";
  for (const j of top) {
    out += buf.toString("latin1", starts[j], starts[j] + lens[j]) + " " + counts[j] + "\n";
  }
  return out;
}

if (existsSync("/input")) {
  mkdirSync("/output", { recursive: true });
  for (const name of readdirSync("/input")) {
    if (!name.endsWith(".in")) continue;
    const data = readFileSync("/input/" + name);
    writeFileSync("/output/" + name.slice(0, -3) + ".out", top10(data));
  }
} else {
  const chunks: Buffer[] = [];
  process.stdin.on("data", (d: Buffer) => chunks.push(d));
  process.stdin.on("end", () => {
    process.stdout.write(top10(Buffer.concat(chunks)));
  });
}
