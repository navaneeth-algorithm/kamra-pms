"""Guest emails: booking confirmation and the self check-in link, email first."""

from __future__ import annotations

from unittest.mock import patch

import frappe
from frappe.utils import add_days, nowdate

from kamra import guest_mail
from kamra.api import send_precheckin_link
from kamra.prearrival import run_prearrival_outreach
from kamra.tests.audit_fixtures import (PROP_A, AuditTestCase, make_guest,
                                        make_property, make_reservation, make_room_type)


class TestGuestMail(AuditTestCase):
	def setUp(self):
		super().setUp()
		make_property(PROP_A, auto_send_checkin_links=1)
		frappe.db.set_value("Property", PROP_A, "email", "desk@hotel.example")
		frappe.db.delete("Channel Provider Connection", {"property": PROP_A})
		self.rt = make_room_type(PROP_A)
		tomorrow = add_days(nowdate(), 1)
		self.res = make_reservation(
			PROP_A, self.rt, tomorrow, add_days(tomorrow, 1),
			guest=make_guest(email="guest@example.com", phone="+919800000002")).name

	def _marked(self):
		return frappe.db.get_value("Reservation", self.res, "precheckin_link_sent")

	def test_the_link_goes_by_email_from_the_hotel(self):
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail:
			out = send_precheckin_link(self.res, "Email")
		self.assertTrue(out["sent"])
		self.assertEqual(out["channel"], "Email")
		self.assertIsNotNone(self._marked())
		kw = sendmail.call_args.kwargs
		self.assertEqual(kw["recipients"], ["guest@example.com"])
		self.assertEqual(kw["reply_to"], "desk@hotel.example")
		self.assertIn(out["link"], kw["message"])

	def test_auto_falls_back_to_whatsapp_when_there_is_no_email(self):
		frappe.db.set_value("Guest", frappe.db.get_value("Reservation", self.res, "guest"),
		                    "email", None)
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail, \
		     patch("kamra.agents_channels.send_outbound",
		           return_value={"sent": True, "provider": "Custom"}):
			out = send_precheckin_link(self.res, "Auto")
		sendmail.assert_not_called()
		self.assertEqual(out["channel"], "WhatsApp")

	def test_no_email_account_sends_nothing_and_does_not_mark(self):
		with patch.object(guest_mail, "email_ready", return_value=False), \
		     patch("frappe.sendmail") as sendmail:
			out = send_precheckin_link(self.res, "Email")
		sendmail.assert_not_called()
		self.assertFalse(out["sent"])
		self.assertIsNone(self._marked())

	def test_an_unknown_channel_is_refused(self):
		with self.assertRaises(frappe.ValidationError):
			send_precheckin_link(self.res, "Pigeon")

	def test_the_daily_run_emails_without_a_whatsapp_line(self):
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail:
			run_prearrival_outreach(horizon_days=2)
		self.assertIn(["guest@example.com"],
		              [c.kwargs["recipients"] for c in sendmail.call_args_list])
		self.assertIsNotNone(self._marked())

	def test_booking_confirmation_carries_the_check_in_link(self):
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail:
			out = guest_mail.send_booking_confirmation(self.res)
		self.assertTrue(out["sent"])
		token = frappe.db.get_value("Reservation", self.res, "precheckin_token")
		self.assertIn(f"/pranele/checkin/{token}", sendmail.call_args.kwargs["message"])

	def test_ota_bookings_get_no_confirmation(self):
		frappe.db.set_value("Reservation", self.res, "source", "OTA")
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail:
			out = guest_mail.send_booking_confirmation(self.res)
		sendmail.assert_not_called()
		self.assertEqual(out["reason"], "ota_confirms")

	def test_names_in_the_email_are_escaped(self):
		frappe.db.set_value("Reservation", self.res, "guest_name", "<b>Eve</b>")
		with patch.object(guest_mail, "email_ready", return_value=True), \
		     patch("frappe.sendmail") as sendmail:
			guest_mail.send_booking_confirmation(self.res)
		self.assertNotIn("<b>Eve</b>", sendmail.call_args.kwargs["message"])
