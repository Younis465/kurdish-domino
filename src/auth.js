// Passwords are stored only as salted PBKDF2 hashes; session tokens only as SHA-256.
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const token = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export async function hashPassword(pw, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256));
}
export function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// Names: Kurdish, Arabic or Latin letters and digits. Look-alike letters are unified
// so "علی" and "علي" cannot be two different people.
export function cleanName(s) {
  s = String(s || '').normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim();
  return /^[\p{L}\p{N}][\p{L}\p{N}\u200c _.-]{1,15}$/u.test(s) ? s : null;
}
export const nameKey = s => s.toLowerCase().replace(/[\u200c _.-]/g, '').replace(/[ىې]/g, 'ی').replace(/[ھہة]/g, 'ه');
export const digits = s => String(s || '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0);
