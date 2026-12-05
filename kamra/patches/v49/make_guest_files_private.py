"""Move files already attached to guests, bookings and bills from public
to private files (see kamra.file_privacy). Safe to run twice: only public
files move."""

import frappe

from kamra.file_privacy import PRIVATE_FOR, make_private


def execute():
	for name in frappe.get_all("File", filters={
			"attached_to_doctype": ("in", PRIVATE_FOR), "is_private": 0,
			"is_folder": 0, "file_url": ("like", "/files/%")}, pluck="name"):
		try:
			make_private(frappe.get_doc("File", name))
		except Exception:
			# a file missing on disk can't be moved: leave it and say so
			frappe.log_error(f"Could not make file {name} private", "make_guest_files_private")
