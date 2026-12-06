"""Companies and travel agents on a site shared by hotels of different
owners (strict property scope): each record belongs to one hotel.

A chain (one owner, scope off) keeps one site-wide list, as before."""

import frappe
from frappe import _


def strict() -> bool:
	from kamra.authz import _strict_scope
	return _strict_scope()


def claim_home(doc) -> None:
	"""before_insert: under strict scope a new company or agent belongs to
	the hotel named on it, else to the user's only hotel. Staff limited to
	hotels must pick one of theirs."""
	if not strict():
		return
	from kamra.authz import assert_property_access, home_property, restricted_properties
	doc.property = home_property(doc.get("property"))
	if doc.property and not doc.flags.ignore_permissions:
		assert_property_access(doc.property)
	elif restricted_properties() is not None:
		frappe.throw(_("Pick the hotel this {0} belongs to.").format(_(doc.doctype)))


def keep_home(doc) -> None:
	"""validate: a restricted user can't move a record to a hotel they don't
	work at (has_permission checks the hotel it is at now)."""
	if strict() and not doc.is_new() and doc.has_value_changed("property") and doc.property:
		from kamra.authz import assert_property_access
		assert_property_access(doc.property)


def name_for(doc, label: str) -> str:
	"""The record's name: its label, as before. Under strict scope a label
	another hotel already uses gets this hotel's name after it, so two
	owners can each have an "Acme Pvt Ltd" without seeing each other's."""
	label = (label or "").strip()
	if not strict() or not frappe.db.exists(doc.doctype, label):
		return label
	base = f"{label} - {doc.property}" if doc.property else label
	name, n = base, 1
	while frappe.db.exists(doc.doctype, name):
		n += 1
		name = f"{base} ({n})"
	return name


def assert_access(doctype: str, name: str | None) -> None:
	"""Refuse a company or agent another owner's hotel holds."""
	if not name or not strict():
		return
	from kamra.authz import assert_record_access
	assert_record_access(doctype, name)


_BOOKING_LINKS = (("guest", "Guest", "guest profile"),
                  ("company", "Corporate Account", "company"),
                  ("travel_agent", "Travel Agent", "travel agent"))


def keep_to_hotel(res) -> None:
	"""Reservation.validate: under strict scope the guest, company and
	travel agent a booking names belong to the booking's hotel. One with
	no hotel yet (made before this rule, or by an admin) becomes this
	hotel's: its first booking claims it. One that belongs to another hotel
	is refused, so no booking can join two owners' records."""
	if not strict() or not res.property:
		return
	for field, doctype, label in _BOOKING_LINKS:
		name = res.get(field)
		if not name or (not res.is_new() and not res.has_value_changed(field)):
			continue
		home = frappe.db.get_value(doctype, name, "property")
		if not home:
			frappe.db.set_value(doctype, name, "property", res.property,
			                    update_modified=False)
		elif home != res.property:
			frappe.throw(_("This {0} belongs to another hotel. Make a new one "
			               "at {1}.").format(_(label), res.property),
			             frappe.PermissionError)
