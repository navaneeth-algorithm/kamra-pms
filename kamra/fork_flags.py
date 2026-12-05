"""Switches for the Pranele fork (inbenne/redesign).

Kept in this one file of our own, so syncing with upstream Kamra never
conflicts here; upstream files only call it.

kamra_extras_on() - Kamra's own commercial extras: the Kamra Enterprise card
in the Marketplace (paid program, HeyKoala voice and WhatsApp concierge), and
the daily install heartbeat and property registration sent to kamrapms.com.
Pranele runs without them, so they are off. Site config
`pranele_kamra_extras: 1` turns them back on (upstream's own tests use it).
"""

import frappe
from frappe.utils import cint


def kamra_extras_on() -> bool:
	return bool(cint(frappe.conf.get("pranele_kamra_extras")))
