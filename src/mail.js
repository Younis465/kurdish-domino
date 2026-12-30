// Players who joined while Gmail was asked for may still type that address in place of their name when signing in.
// Nothing is sent, and no new address is ever asked for or stored.
// One inbox, one account: Gmail ignores dots, capitals and anything after a plus.
export function gmailKey(s) {
  const m = String(s || '').trim().toLowerCase().match(/^([a-z0-9][a-z0-9.]{3,40})(?:\+[a-z0-9._-]{0,30})?@(?:gmail|googlemail)\.com$/);
  return m ? m[1].replace(/\./g, '') + '@gmail.com' : null;
}
