// IMA ADPCM: speech at a quarter of its size, understood by every browser. Each piece stands alone.
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8], clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let index = 0;
function next(s, code) {
  const step = STEP[s.i]; let d = step >> 3; if (code & 4) d += step; if (code & 2) d += step >> 1; if (code & 1) d += step >> 2;
  s.v = clip(s.v + (code & 8 ? -d : d), -32768, 32767); s.i = clip(s.i + MOVE[code & 7], 0, 88);
}
export function encode(x) {
  const s = { v: Math.round(clip(x[0], -1, 1) * 32767), i: index }, out = new Uint8Array(3 + (x.length >> 1)); out[0] = s.v & 255; out[1] = (s.v >> 8) & 255; out[2] = s.i;
  for (let n = 0; n < x.length; n++) {
    let d = Math.round(clip(x[n], -1, 1) * 32767) - s.v, code = 0, step = STEP[s.i]; if (d < 0) { code = 8; d = -d; }
    if (d >= step) { code |= 4; d -= step; } step >>= 1; if (d >= step) { code |= 2; d -= step; } step >>= 1; if (d >= step) code |= 1;
    next(s, code); out[3 + (n >> 1)] |= n & 1 ? code << 4 : code;
  }
  index = s.i; return btoa(String.fromCharCode(...out));
}
export function decode(text) {
  const b = Uint8Array.from(atob(text), c => c.charCodeAt(0)), s = { v: (b[0] | (b[1] << 8)) << 16 >> 16, i: Math.min(88, b[2]) }, x = new Float32Array(Math.max(1, (b.length - 3) * 2));
  for (let n = 0; n < (b.length - 3) * 2; n++) { next(s, n & 1 ? b[3 + (n >> 1)] >> 4 : b[3 + (n >> 1)] & 15); x[n] = s.v / 32768; }
  return x;
}
