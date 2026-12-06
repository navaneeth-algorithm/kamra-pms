"""Pranele fork: Kamra's commercial extras stay off (kamra.fork_flags).

No Kamra Enterprise card, no heartbeat or registration sent to
kamrapms.com - unless site config `pranele_kamra_extras: 1` asks for them.
kamrapms.com is never contacted: requests is patched."""

from __future__ import annotations

import os
from unittest.mock import patch

import frappe

from kamra import marketplace
from kamra import telemetry as tm
from kamra.tests.audit_fixtures import PROP_A, AuditTestCase


class TestForkFlags(AuditTestCase):
	def setUp(self):
		super().setUp()
		frappe.db.set_default(tm.OFF_KEY, "0")
		self._extras = frappe.conf.pop("pranele_kamra_extras", None)
		self._conf = frappe.conf.pop("kamra_telemetry", None)
		self._env = patch.dict(os.environ, {"KAMRA_TELEMETRY": "", "DO_NOT_TRACK": ""})
		self._env.start()

	def tearDown(self):
		self._env.stop()
		frappe.conf.pop("pranele_kamra_extras", None)
		if self._extras is not None:
			frappe.conf["pranele_kamra_extras"] = self._extras
		if self._conf is not None:
			frappe.conf["kamra_telemetry"] = self._conf
		super().tearDown()

	def categories(self):
		return [c["category"] for c in marketplace.registry(PROP_A)]

	def test_no_heartbeat_even_with_the_settings_switch_on(self):
		self.assertFalse(tm.enabled())
		self.assertTrue(tm.disabled_by_config())
		with patch("requests.post") as post:
			self.assertFalse(tm.send_heartbeat())
		post.assert_not_called()

	def test_registration_is_never_sent(self):
		with patch("requests.request") as req:
			out = tm.save_registration("Kumbashi Stay", "owner@example.com")
			self.assertFalse(out["sent"])
			self.assertFalse(tm.remove_registration()["sent"])
		req.assert_not_called()

	def test_no_kamra_enterprise_card(self):
		self.assertNotIn("Kamra Enterprise", self.categories())
		self.assertIn("Kamra apps", self.categories())

	def test_site_config_brings_the_extras_back(self):
		frappe.conf["pranele_kamra_extras"] = 1
		self.assertTrue(tm.enabled())
		self.assertIn("Kamra Enterprise", self.categories())

	def test_update_notice_only_for_system_managers(self):
		from kamra import health
		from kamra.fork_flags import update_notice_for_user
		from kamra.tests.audit_fixtures import ensure_user

		ensure_user("ut.fork.hoteladmin@test.local", ["Hotel Admin"])
		self.assertTrue(update_notice_for_user("Administrator"))
		self.assertFalse(update_notice_for_user("ut.fork.hoteladmin@test.local"))
		frappe.set_user("ut.fork.hoteladmin@test.local")  # nosemgrep: frappe-setuser -- persona
		try:
			self.assertEqual(health.update_nag(), {"available": False, "reason": "role"})
		finally:
			frappe.set_user("Administrator")  # nosemgrep: frappe-setuser -- persona
