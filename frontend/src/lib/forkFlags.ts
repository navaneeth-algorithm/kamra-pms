/** Switches for the Pranele fork, kept in this one file of our own so
 *  upstream syncs never conflict here (the backend twin is kamra/fork_flags.py).
 *
 *  HIDE_KAMRA_OFFERS hides Kamra's own commercial extras: the setup prompt
 *  for Kamra Enterprise (paid program, HeyKoala WhatsApp concierge) and the
 *  Usage reporting page and setup card for the kamrapms.com heartbeat. The
 *  server keeps them off too, so this is only what is shown. */
export const HIDE_KAMRA_OFFERS = true
