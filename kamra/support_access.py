"""Record when someone with all-hotels access opens a hotel's data.

On a site shared by hotels of different owners (strict property scope),
only Administrator and System Manager see every hotel: that is the
platform's own support team. Each time one of them opens a hotel's guest,
booking, bill or company, or calls a Kamra action aimed at that hotel,
a "support_access" row lands in that hotel's activity log (Agent Action
Log), naming who, what and when. At most one row per person, hotel and
action an hour, so a support session reads as a few lines, not hundreds.

Background jobs and the console aren't logged: only web requests.
"""

import frappe

ACTION = "support_access"
WINDOW_SECONDS = 3600


def _strict() -> bool:
	from kamra.authz import _strict_scope
	return _strict_scope()


def _all_hotels_user() -> bool:
	from kamra.authz import restricted_properties
	user = frappe.session.user
	return bool(user and user != "Guest" and restricted_properties(user) is None)


def _web_request() -> bool:
	return bool(getattr(frappe.local, "request", None))


def record(property: str | None, what: str, doctype: str | None = None,
           name: str | None = None) -> None:
	"""Log one access by an all-hotels user to `property`'s data. Never
	raises: logging must not block support work."""
	try:
		if not property or not _strict() or not _all_hotels_user():
			return
		if not (_web_request() or frappe.flags.get("support_access_force")):
			return
		user = frappe.session.user
		key = f"kamra:support_access:{user}:{property}:{what}"
		if frappe.cache.get_value(key):
			return
		frappe.cache.set_value(key, 1, expires_in_sec=WINDOW_SECONDS)
		from kamra.savings import log_action
		log_action(ACTION, doctype, name, property,
		           rationale=f"{user} (all-hotels access) opened {what}",
		           agent_name=None, channel="Desk")
	except Exception:
		frappe.log_error("support access log failed", "kamra.support_access")


def on_load(doc, method=None) -> None:
	"""doc_events onload (Desk form, frappe.client.get) for guest, booking,
	bill and company records."""
	prop = doc.get("property")
	if not prop and doc.doctype == "Folio" and doc.get("reservation"):
		prop = frappe.db.get_value("Reservation", doc.reservation, "property")
	record(prop, f"{doc.doctype} {doc.name}", doc.doctype, doc.name)


def on_endpoint(fn, args, kwargs) -> None:
	"""require_perm / require_roles: a Kamra action aimed at one hotel."""
	if not _strict():
		return
	try:
		import inspect

		from kamra.authz import SCOPED_ARGS
		try:
			bound = inspect.signature(fn).bind_partial(*args, **kwargs).arguments
		except TypeError:
			bound = kwargs
		prop = bound.get("property") if isinstance(bound.get("property"), str) else None
		ref_dt = ref_name = None
		if not prop:
			for arg, value in bound.items():
				doctypes = SCOPED_ARGS.get(arg)
				if not doctypes or not isinstance(value, str):
					continue
				for dt in doctypes:
					if dt == "Guest":
						p = frappe.db.get_value("Guest", value, "property")
					elif frappe.get_meta(dt).has_field("property"):
						p = frappe.db.get_value(dt, value, "property")
					else:
						p = None
					if p:
						prop, ref_dt, ref_name = p, dt, value
						break
				if prop:
					break
		if prop:
			record(prop, f"{fn.__module__}.{fn.__name__}", ref_dt, ref_name)
	except Exception:
		frappe.log_error("support access log failed", "kamra.support_access")
