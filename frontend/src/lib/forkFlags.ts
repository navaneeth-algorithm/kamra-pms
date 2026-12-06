/** Switches for the Pranele fork, kept in this one file of our own so
 *  upstream syncs never conflict here (the backend twin is kamra/fork_flags.py).
 *
 *  HIDE_KAMRA_OFFERS hides Kamra's own commercial extras: the setup prompt
 *  for Kamra Enterprise (paid program, HeyKoala WhatsApp concierge) and the
 *  Usage reporting page and setup card for the kamrapms.com heartbeat. The
 *  server keeps them off too, so this is only what is shown. */
export const HIDE_KAMRA_OFFERS = true

/** Roles that see the "Kamra x.y.z is available" banner. Hotel staff on a
 *  shared Pranele site (Hotel Admin included) can't upgrade the site, so only
 *  Pranele's own system administrators see it. Twin of
 *  UPDATE_NOTICE_ROLES in kamra/fork_flags.py. */
export const UPDATE_NOTICE_ROLES = ["System Manager", "Administrator"]
