"""Emailing the guest their invoice: only an issued invoice, only on Send."""

from __future__ import annotations

from unittest.mock import patch

import frappe

from kamra import api, guest_mail
from kamra.invoice_mail import invoice_html, send_invoice
from kamra.tests.audit_fixtures import (
	PROP_A,
	TODAY,
	AuditTestCase,
	d,
	guest_folio,
	make_guest,
	make_property,
	make_reservation,
	make_room,
	make_room_type,
)


class InvoiceMailTestCase(AuditTestCase):
	properties = (PROP_A,)

	def setUp(self):
		super().setUp()
		self.at(TODAY, "kamra.folio", "kamra.business_date", "kamra.ledger")
		make_property(PROP_A, business_date=TODAY)
		frappe.db.set_value("Property", PROP_A, "email", "desk@hotel.example")
		rt = make_room_type(PROP_A, "STD", base_price=1000)
		room = make_room(PROP_A, rt, "101")
		self.guest = make_guest(email="guest@example.com")
		res = make_reservation(PROP_A, rt, d(-1), TODAY, status="Checked In",
		                       room=room, guest=self.guest)
		self.folio = guest_folio(res.name)
		api.add_folio_charge(self.folio, "Food & Beverage", "UT Dinner", 500, gst_rate=0)

	def _issue(self):
		frappe.db.set_value("Folio", self.folio, "invoice_number", "UT-INV-0001")

	def test_an_open_bill_is_not_sent(self):
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail, \
		     self.assertRaises(frappe.ValidationError):
			send_invoice(self.folio)
		sendmail.assert_not_called()

	def test_the_invoice_goes_to_the_guest_as_a_pdf(self):
		self._issue()
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.utils.pdf.get_pdf", return_value=b"%PDF-1.4"), \
		     patch("frappe.sendmail") as sendmail:
			out = send_invoice(self.folio)
		self.assertEqual(out, {"sent_to": "guest@example.com", "attachment": "pdf"})
		kw = sendmail.call_args.kwargs
		self.assertEqual(kw["recipients"], ["guest@example.com"])
		self.assertEqual(kw["reply_to"], "desk@hotel.example")
		self.assertEqual(kw["attachments"][0]["fname"], "Invoice-UT-INV-0001.pdf")

	def test_a_typed_address_is_kept_for_a_guest_with_none(self):
		frappe.db.set_value("Guest", self.guest, "email", None)
		self._issue()
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.utils.pdf.get_pdf", return_value=b"%PDF-1.4"), \
		     patch("frappe.sendmail"):
			send_invoice(self.folio, email="new@example.com")
		self.assertEqual(frappe.db.get_value("Guest", self.guest, "email"),
		                 "new@example.com")

	def test_a_bad_address_is_refused(self):
		self._issue()
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail, \
		     self.assertRaises(frappe.ValidationError):
			send_invoice(self.folio, email="not-an-address")
		sendmail.assert_not_called()

	def test_without_email_set_up_it_says_so(self):
		self._issue()
		with patch.object(guest_mail, "email_ready", return_value=False), \
		     self.assertRaisesRegex(frappe.ValidationError, "not set up"):
			send_invoice(self.folio)

	def test_the_page_lists_the_charges_and_escapes_them(self):
		self._issue()
		frappe.db.set_value("Folio Charge", {"parent": self.folio,
		                                     "description": "UT Dinner"},
		                    "description", "<script>x</script>")
		page = invoice_html(api.folio_invoice(self.folio))
		self.assertIn("UT-INV-0001", page)
		self.assertNotIn("<script>x</script>", page)
