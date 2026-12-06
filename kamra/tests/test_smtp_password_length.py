"""A ZeptoMail SMTP token (144 characters) fits the Email Account password."""

import frappe
from frappe.tests import IntegrationTestCase

from kamra.install import SMTP_PASSWORD_LENGTH, ensure_long_smtp_passwords


class SmtpPasswordLengthTestCase(IntegrationTestCase):
	def test_password_takes_a_long_token(self):
		ensure_long_smtp_passwords()
		frappe.clear_cache(doctype="Email Account")
		field = frappe.get_meta("Email Account").get_field("password")
		self.assertGreaterEqual(field.length, SMTP_PASSWORD_LENGTH)
		self.assertGreaterEqual(field.length, 144)

	def test_running_twice_is_harmless(self):
		ensure_long_smtp_passwords()
		ensure_long_smtp_passwords()
		self.assertEqual(frappe.db.count("Property Setter", {
			"doc_type": "Email Account", "field_name": "password", "property": "length"}), 1)
