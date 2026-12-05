"""Give each guest profile, company and travel agent its home hotel: the
one hotel it has bookings (or, for a company, a city ledger account) at.
A record used at more than one hotel, or never used, is left blank: under
strict property scope its next booking claims it, and an admin can set it.

Safe to run twice: only blank home hotels are filled."""

import frappe


def _only_hotel(rows) -> dict[str, str]:
	seen: dict[str, set] = {}
	for name, prop in rows:
		if name and prop:
			seen.setdefault(name, set()).add(prop)
	return {name: next(iter(props)) for name, props in seen.items() if len(props) == 1}


def _fill(doctype: str, homes: dict[str, str]) -> None:
	blank = set(frappe.db.sql_list(  # nosemgrep: frappe-sql-format-injection -- doctype is one of the constants in execute
		f"SELECT name FROM `tab{doctype}` WHERE IFNULL(property, '') = ''"))
	for name in blank & set(homes):
		frappe.db.set_value(doctype, name, "property", homes[name], update_modified=False)


def execute():
	for doctype in ("Guest", "Corporate Account", "Travel Agent"):
		frappe.reload_doc("kamra", "doctype", frappe.scrub(doctype))

	_fill("Guest", _only_hotel(frappe.db.sql(
		"SELECT guest, property FROM `tabReservation` WHERE IFNULL(guest, '') != ''")))

	company_rows = list(frappe.db.sql(
		"SELECT company, property FROM `tabReservation` WHERE IFNULL(company, '') != ''"))
	company_rows += list(frappe.db.sql(
		"SELECT company, property FROM `tabCity Ledger Account` WHERE IFNULL(company, '') != ''"))
	_fill("Corporate Account", _only_hotel(company_rows))

	_fill("Travel Agent", _only_hotel(frappe.db.sql(
		"SELECT travel_agent, property FROM `tabReservation`"
		" WHERE IFNULL(travel_agent, '') != ''")))
