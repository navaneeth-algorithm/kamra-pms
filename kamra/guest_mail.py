"""Guest emails: the booking confirmation and the self check-in link.

Email is the cheapest way to reach a guest, so it is the first choice for
anything that does not need an answer in the next minute. Sending goes
through the site's default outgoing Email Account (Frappe's own mail
stack): on a hosted site that is an SMTP relay such as Zoho CPaaS
(ZeptoMail), set up once under Email Account - no code per provider.

Every hotel on a shared site sends from that one account. The guest sees
the hotel's name as the sender and a reply goes to the hotel's own email
(Property.email), never to the shared sending address.

Sends are best-effort: a booking never fails because mail is down. A
property with no outgoing account, or a guest with no email, is skipped.
"""

from __future__ import annotations

from email.utils import formataddr

import frappe
from frappe import _

from kamra.pranele_brand import PRANELE_BLUE

# OTA guests get their confirmation from the OTA; they still get the
# check-in link (the reminder), which the OTA cannot send for us
NO_CONFIRMATION_SOURCES = {"OTA"}


def email_ready() -> bool:
	"""True when the site can send mail: one outgoing account is the default."""
	return bool(frappe.db.exists(
		"Email Account", {"enable_outgoing": 1, "default_outgoing": 1}))


def precheckin_url(token: str) -> str:
	return f"{frappe.utils.get_url()}/pranele/checkin/{token}"


def _sender(prop) -> str | None:
	"""'<Hotel name> <shared sending address>' so the inbox shows the hotel."""
	addr = frappe.db.get_value(
		"Email Account", {"enable_outgoing": 1, "default_outgoing": 1}, "email_id")
	if not addr:
		return None
	return formataddr((prop.property_name or prop.name, addr))


def _layout(prop, heading: str, paragraphs: list[str], button: tuple[str, str] | None = None,
            footer: list[str] | None = None) -> str:
	"""A plain, mobile-friendly email body. Every value is escaped here."""
	esc = frappe.utils.escape_html
	logo = prop.get("logo_url")
	if logo and logo.startswith("/"):
		logo = frappe.utils.get_url() + logo
	parts = ['<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;'
	         'margin:0 auto;color:#18181b;font-size:15px;line-height:1.5">']
	if logo:
		parts.append(f'<p><img src="{esc(logo)}" alt="{esc(prop.property_name or "")}" '
		             'style="max-height:56px"></p>')
	parts.append(f'<h2 style="font-size:20px;margin:16px 0">{esc(heading)}</h2>')
	parts += [f"<p>{esc(p)}</p>" for p in paragraphs]
	if button:
		label, url = button
		parts.append(
			f'<p style="margin:24px 0"><a href="{esc(url)}" style="background:{PRANELE_BLUE};'
			'color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;'
			f'display:inline-block;font-weight:bold">{esc(label)}</a></p>'
			f'<p style="font-size:13px;color:#52525b">{esc(_("Or open this link:"))} '
			f'<a href="{esc(url)}">{esc(url)}</a></p>')
	contact = " · ".join(x for x in (
		prop.property_name,
		", ".join(x for x in (prop.get("address_line"), prop.get("city")) if x),
		prop.get("phone"), prop.get("email")) if x)
	for line in (footer or []):
		parts.append(f'<p style="font-size:13px;color:#52525b">{esc(line)}</p>')
	parts.append(f'<hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0">'
	             f'<p style="font-size:12px;color:#71717a">{esc(contact)}</p></div>')
	return "".join(parts)


def send_to_guest(prop, recipient: str, subject: str, html: str, *,
                  reference_doctype: str, reference_name: str,
                  attachments: list | None = None, now: bool = False) -> None:
	"""One email to a guest from the hotel: hotel name as sender, replies to
	the hotel. Raises on a bad address so a desk action can say so."""
	frappe.sendmail(
		recipients=[recipient],
		sender=_sender(prop),
		reply_to=prop.get("email") or None,
		subject=subject,
		message=html,
		reference_doctype=reference_doctype,
		reference_name=reference_name,
		attachments=attachments,
		now=now,
	)


def _stay(reservation: str):
	res = frappe.get_doc("Reservation", reservation)
	prop = frappe.get_cached_doc("Property", res.property)
	email = (frappe.db.get_value("Guest", res.guest, "email") or "").strip() \
		if res.guest else ""
	return res, prop, email


def _checkin_line(prop) -> str:
	time = str(prop.get("checkin_time") or "")[:5]
	return _("Check-in is from {0}.").format(time) if time else ""


def send_precheckin_email(reservation: str) -> dict:
	"""Email the guest their self check-in link. Returns {"sent": bool, ...};
	never raises, so the daily run and the desk can fall back."""
	if not email_ready():
		return {"sent": False, "reason": "no_email_account"}
	res, prop, email = _stay(reservation)
	if not email:
		return {"sent": False, "reason": "guest_has_no_email"}
	if not res.precheckin_token:
		return {"sent": False, "reason": "no_token"}
	name = res.guest_name or _("Guest")
	html = _layout(
		prop,
		_("Check in online before you arrive"),
		[_("Hello {0},").format(name),
		 _("Your stay at {0} is on {1} to {2}. Save time at the front desk: "
		   "fill in your details and ID online now, and we will have everything "
		   "ready when you arrive.").format(
			prop.property_name, frappe.utils.formatdate(res.check_in_date),
			frappe.utils.formatdate(res.check_out_date)),
		 *[x for x in (_checkin_line(prop),) if x]],
		button=(_("Check in online"), precheckin_url(res.precheckin_token)),
		footer=[_("Booking reference: {0}").format(res.name)])
	try:
		send_to_guest(prop, email, _("Check in online for your stay at {0}").format(
			prop.property_name), html, reference_doctype="Reservation",
			reference_name=res.name)
	except Exception as exc:
		frappe.log_error(title=f"Check-in link email failed: {res.name}")
		return {"sent": False, "reason": str(exc)[:200]}
	return {"sent": True, "to": email}


def send_booking_confirmation(reservation: str) -> dict:
	"""The booking confirmation email, with the self check-in link in it.
	Enqueued after a booking is confirmed (Reservation controller)."""
	from kamra.settings import get_setting

	if not email_ready():
		return {"sent": False, "reason": "no_email_account"}
	res, prop, email = _stay(reservation)
	if res.status != "Confirmed":
		return {"sent": False, "reason": "not_confirmed"}
	if res.source in NO_CONFIRMATION_SOURCES:
		return {"sent": False, "reason": "ota_confirms"}
	if not int(get_setting(res.property, "email_booking_confirmation") or 0):
		return {"sent": False, "reason": "switched_off"}
	if not email:
		return {"sent": False, "reason": "guest_has_no_email"}
	name = res.guest_name or _("Guest")
	nights = int(res.get("nights") or 0)
	paragraphs = [
		_("Hello {0},").format(name),
		_("Thank you for booking with {0}. Your stay is confirmed.").format(
			prop.property_name),
		_("Arrival: {0}").format(frappe.utils.formatdate(res.check_in_date)),
		_("Departure: {0}").format(frappe.utils.formatdate(res.check_out_date))
		+ (" " + _("({0} nights)").format(nights) if nights > 1 else ""),
	]
	room_type = res.get("room_type") and frappe.db.get_value(
		"Room Type", res.room_type, "room_type_name")
	if room_type:
		paragraphs.append(_("Room: {0}").format(room_type))
	if _checkin_line(prop):
		paragraphs.append(_checkin_line(prop))
	button = None
	if res.precheckin_token:
		paragraphs.append(_("You can check in online now and skip the queue at "
		                    "the front desk."))
		button = (_("Check in online"), precheckin_url(res.precheckin_token))
	html = _layout(
		prop, _("Your booking is confirmed"), paragraphs, button=button,
		footer=[_("Booking reference: {0}").format(res.name),
		        _("Questions? Just reply to this email.")])
	try:
		send_to_guest(prop, email, _("Booking confirmed: {0}, {1}").format(
			prop.property_name, frappe.utils.formatdate(res.check_in_date)), html,
			reference_doctype="Reservation", reference_name=res.name)
	except Exception as exc:
		frappe.log_error(title=f"Booking confirmation email failed: {res.name}")
		return {"sent": False, "reason": str(exc)[:200]}
	return {"sent": True, "to": email}


def queue_booking_confirmation(reservation: str) -> None:
	"""Called from the Reservation controller: enqueue only when mail can
	go, so a site without email pays nothing."""
	if email_ready():
		frappe.enqueue("kamra.guest_mail.send_booking_confirmation",
		               reservation=reservation, queue="short",
		               enqueue_after_commit=True)
