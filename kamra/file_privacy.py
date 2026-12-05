"""Guest documents are never public files.

Frappe's own upload (Desk attach, /api/method/upload_file) takes
is_private from the browser. Kamra's ID capture always writes private
files (kamra.id_documents), but a file attached through Desk or REST to a
guest, booking or bill could still land in public/files, where anyone with
the link can open it without logging in. This moves such a file to private
files as soon as it is saved: it can then be opened only by someone who
may open the record it hangs from (so not by another hotel's staff).
"""

import frappe
from frappe.utils import cint

# Records that hold a guest's identity, stay or money: an ID scan, a
# registration card, an invoice, a company's contract.
PRIVATE_FOR = (
	"Guest", "Reservation", "Folio", "Folio Reprint", "Proforma Folio",
	"Credit Note", "Cancelled Invoice", "ZATCA Invoice", "Security Deposit",
	"Corporate Account", "City Ledger Account", "Travel Agent",
	"Group Booking", "Itinerary", "Venue Booking", "Recreation Customer",
)


def needs_private(doc) -> bool:
	return (doc.attached_to_doctype in PRIVATE_FOR
	        and not cint(doc.is_private)
	        and not doc.get("is_folder")
	        and (doc.file_url or "").startswith("/files/"))


def make_private(doc, method=None) -> None:
	"""File after_insert (and the patch for files already saved)."""
	if not needs_private(doc):
		return
	old_url = doc.file_url
	doc.is_private = 1
	doc.flags.ignore_permissions = True
	doc.save()  # Frappe moves the file to private/files and fixes file_url
	field = doc.get("attached_to_field")
	if field and doc.attached_to_name and frappe.db.exists(doc.attached_to_doctype, doc.attached_to_name):
		if frappe.db.get_value(doc.attached_to_doctype, doc.attached_to_name, field) == old_url:
			frappe.db.set_value(doc.attached_to_doctype, doc.attached_to_name, field,
			                    doc.file_url, update_modified=False)
