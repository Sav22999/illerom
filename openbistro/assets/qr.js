/**
 * QR codes, drawn here: no service is asked and nothing leaves the page. Bytes, error correction M (15%), versions 1 to 10
 * (up to 213 characters), as in ISO/IEC 18004.
 */
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346]; // codewords of each version
const EC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26]; // of which for the correction, in each block
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function correction(data, n) {
  let g = [1]; // the generator polynomial
  for (let i = 0; i < n; i++) { const next = new Array(g.length + 1).fill(0); g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); }); g = next; }
  const r = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const k = r[i]; if (k) g.forEach((c, j) => { r[i + j] ^= mul(c, k); }); }
  return r.slice(data.length);
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

/** How hard a pattern is to read: the mask with the lowest number is used. */
function penalty(m) {
  const n = m.length;
  let p = 0, dark = 0;
  for (const at of [(a, b) => m[a][b], (a, b) => m[b][a]]) {
    for (let a = 0; a < n; a++) {
      let run = 1, line = '';
      for (let b = 0; b < n; b++) {
        line += at(a, b);
        if (b && at(a, b) === at(a, b - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
      }
      for (const x of ['10111010000', '00001011101']) for (let i = line.indexOf(x); i >= 0; i = line.indexOf(x, i + 1)) p += 40;
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += m[y][x];
    if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) p += 3;
  }
  return p + 10 * Math.floor(Math.abs((dark * 20) / (n * n) - 10));
}

/** The squares of the code of a text: rows of 0 and 1. */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = TOTAL.findIndex((t, i) => bytes.length + (i < 9 ? 2 : 3) <= t - EC[i] * BLOCKS[i]);
  if (v < 0) throw new Error('too long for a QR code');
  // the bits: mode, length, bytes, padding
  const room = TOTAL[v] - EC[v] * BLOCKS[v];
  let bits = '0100' + bytes.length.toString(2).padStart(v < 9 ? 8 : 16, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, room * 8 - bits.length));
  bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
  // the blocks, one codeword of each in turn
  const short = Math.floor(room / BLOCKS[v]), long = room % BLOCKS[v];
  const parts = [];
  for (let i = 0, at = 0; i < BLOCKS[v]; i++) { const len = short + (i >= BLOCKS[v] - long ? 1 : 0); parts.push(data.slice(at, at + len)); at += len; }
  const checks = parts.map((p) => correction(p, EC[v]));
  const out = [];
  for (let i = 0; i <= short; i++) for (const p of parts) if (i < p.length) out.push(p[i]);
  for (let i = 0; i < EC[v]; i++) for (const c of checks) out.push(c[i]);
  const stream = out.map((b) => b.toString(2).padStart(8, '0')).join('');

  // the fixed parts
  const n = 21 + 4 * v;
  const m = Array.from({ length: n }, () => new Array(n).fill(null));
  const square = (cx, cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (m[cy + y]?.[cx + x] !== undefined) { const d = Math.max(Math.abs(x), Math.abs(y)); m[cy + y][cx + x] = r === 4 ? +(d !== 2 && d !== 4) : +(d !== 1); } };
  square(3, 3, 4); square(n - 4, 3, 4); square(3, n - 4, 4);
  const a = ALIGN[v];
  for (const y of a) for (const x of a) if (!((x === 6 && (y === 6 || y === n - 7)) || (y === 6 && x === n - 7))) square(x, y, 2);
  for (let i = 8; i < n - 8; i++) { m[6][i] ??= +(i % 2 === 0); m[i][6] ??= +(i % 2 === 0); }
  const ring = (mask) => { // the format, twice around the corners
    let f = mask << 10; // level M is 00
    for (let i = 14; i >= 10; i--) if (f & (1 << i)) f ^= 0x537 << (i - 10);
    f = ((mask << 10) | f) ^ 0x5412;
    const bit = (i) => (f >> i) & 1;
    for (let i = 0; i < 6; i++) { m[i][8] = bit(i); m[8][i] = bit(14 - i); }
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for (let i = 0; i < 8; i++) m[8][n - 1 - i] = bit(i);
    for (let i = 0; i < 7; i++) m[n - 7 + i][8] = bit(8 + i);
    m[n - 8][8] = 1;
  };
  ring(0);
  if (v >= 6) { // the version, from 7 on
    let f = (v + 1) << 12;
    for (let i = 17; i >= 12; i--) if (f & (1 << i)) f ^= 0x1f25 << (i - 12);
    f |= (v + 1) << 12;
    for (let i = 0; i < 18; i++) { const b = (f >> i) & 1; m[Math.floor(i / 3)][n - 11 + (i % 3)] = b; m[n - 11 + (i % 3)][Math.floor(i / 3)] = b; }
  }
  // the bits, two columns at a time from the right corner, up and down
  const free = [];
  for (let x = n - 1, up = true; x > 0; x -= 2, up = !up) {
    if (x === 6) x--;
    for (let k = 0; k < n; k++) { const y = up ? n - 1 - k : k; for (const c of [x, x - 1]) if (m[y][c] === null) free.push([c, y]); }
  }
  let best = null;
  MASKS.forEach((f, i) => {
    free.forEach(([x, y], k) => { m[y][x] = +(stream[k] === '1') ^ +(f(x, y) === 0); });
    ring(i);
    const p = penalty(m);
    if (!best || p < best.p) best = { p, m: m.map((r) => [...r]) };
  });
  return best.m;
}

/** The code as an SVG text, with the quiet margin that readers need. */
export function qrSvg(text, { dark = '#1b2b30', light = '#ffffff', size = 512 } = {}) {
  const m = qr(text);
  const n = m.length + 8;
  let d = '';
  m.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x]) { let w = 1; while (row[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="${light}" d="M0 0h${n}v${n}H0z"/><path fill="${dark}" d="${d}"/></svg>`;
}
