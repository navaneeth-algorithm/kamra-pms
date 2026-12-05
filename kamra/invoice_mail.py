"""Send the guest their invoice by email - only when staff press Send.

The invoice is rendered on the server from the same statement the folio
screen prints (kamra.api.folio_invoice), so the emailed copy and the
printed copy agree line for line. It goes as a PDF; a server that cannot
render PDFs sends the same page as an HTML attachment instead.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import flt

from kamra.authz import require_perm


def _n(v) -> str:
	return f"{flt(v):,.2f}"


def _currency(property: str) -> str:
	try:
		from kamra.localization import pack_for
		prop = frappe.get_cached_doc("Property", property)
		return pack_for(property).locale(prop).get("currency") or ""
	except Exception:
		return ""


def invoice_html(inv: dict, currency: str = "") -> str:
	"""The tax invoice as a printable page, from folio_invoice's payload.
	Every value is escaped here."""
	esc = frappe.utils.escape_html
	p, doc, guest, stay = inv["property"], inv["document"], inv["guest"], inv["stay"]
	bill_to = inv.get("bill_to") or {}
	cur = f" ({esc(currency)})" if currency else ""
	code_label = esc(doc.get("service_code_label") or "SAC")

	def row(cells, head=False, right_from=2):
		tag = "th" if head else "td"
		return "<tr>" + "".join(
			f'<{tag} style="text-align:{"right" if i >= right_from else "left"}">'
			f"{c}</{tag}>" for i, c in enumerate(cells)) + "</tr>"

	header = [
		f'<img src="{esc(p["logo_url"])}" style="max-height:60px"><br>'
		if p.get("logo_url") else "",
		f'<strong style="font-size:18px">{esc(p.get("legal_name") or p.get("name") or "")}</strong><br>',
		esc(p.get("address") or ""), "<br>",
		esc(" · ".join(x for x in (p.get("phone"), p.get("email")) if x)),
	]
	if p.get("gstin"):
		header.append(f'<br>{esc(p.get("tax_id_label") or "GSTIN")}: {esc(p["gstin"])}')

	meta = [
		(_("Invoice number"), doc.get("number")),
		(_("Date"), doc.get("date")),
		(_("Guest"), guest.get("name")),
	]
	if bill_to.get("name"):
		meta.append((_("Bill to"), bill_to["name"]))
	if bill_to.get("gstin"):
		meta.append((_("Buyer GSTIN"), bill_to["gstin"]))
	if stay.get("reservation"):
		meta += [(_("Booking"), stay["reservation"]),
		         (_("Room"), stay.get("room")),
		         (_("Stay"), f'{stay.get("check_in")} to {stay.get("check_out")}')]
	if p.get("place_of_supply"):
		meta.append((_("Place of supply"), p["place_of_supply"]))
	meta_html = "".join(
		f"<tr><td style='color:#52525b;padding-right:12px'>{esc(k)}</td>"
		f"<td>{esc(str(v))}</td></tr>" for k, v in meta if v)

	lines = "".join(row([
		esc(ln.get("posting_date") or ""),
		esc(ln.get("description") or ln.get("charge_type") or ""),
		esc(ln.get("service_code") or ""),
		_n(ln.get("qty")), _n(ln.get("amount")),
		f'{_n(ln.get("gst_rate"))}%', _n(ln.get("gst_amount")), _n(ln.get("total")),
	], right_from=3) for ln in inv.get("lines") or [])

	tax_rows = "".join(row([
		f'{_n(t["rate"])}%', _n(t["taxable"]),
		esc(", ".join(f'{x["label"]} {_n(x["amount"])}' for x in t.get("parts") or [])),
		_n(t["total_tax"]),
	], right_from=1) for t in inv.get("tax_summary") or [])

	pays = "".join(row([
		esc(pm.get("posting_date") or ""),
		esc(" ".join(x for x in (pm.get("payment_kind"), pm.get("mode")) if x)),
		esc(pm.get("reference") or ""), _n(pm.get("amount")),
	], right_from=3) for pm in inv.get("payments") or [])

	folio = inv.get("folio") or {}
	totals = [(_("Total"), folio.get("grand_total")),
	          (_("Paid"), folio.get("payments_total")),
	          (_("Balance"), folio.get("balance"))]
	totals_html = "".join(
		f"<tr><td style='text-align:right;padding-right:12px'>{esc(k)}{cur}</td>"
		f"<td style='text-align:right'><strong>{_n(v)}</strong></td></tr>"
		for k, v in totals if v is not None)

	table = ("width:100%;border-collapse:collapse;font-size:12px;margin:8px 0 16px")
	footer = [x for x in (doc.get("amount_in_words"), p.get("tax_note"),
	                      doc.get("footer"), doc.get("invoice_footer")) if x]
	return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>body{{font-family:Arial,Helvetica,sans-serif;color:#18181b;font-size:13px;margin:24px}}
td,th{{padding:4px 6px;border-bottom:1px solid #e4e4e7}} th{{background:#f4f4f5}}</style>
</head><body>
<table style="width:100%"><tr><td style="border:none;vertical-align:top">{"".join(header)}</td>
<td style="border:none;text-align:right;vertical-align:top">
<div style="font-size:20px;font-weight:bold">{esc(doc.get("title") or _("Tax Invoice"))}</div>
{f'<div>{esc(doc["title_local"])}</div>' if doc.get("title_local") else ""}
</td></tr></table>
<table style="margin:16px 0;font-size:13px">{meta_html}</table>
<table style="{table}">{row([_("Date"), _("Description"), code_label, _("Qty"), _("Amount"),
	_("Tax rate"), _("Tax"), _("Total")], head=True, right_from=3)}{lines}</table>
{f'<table style="{table}">' + row([_("Tax rate"), _("Taxable"), _("Split"), _("Tax")], head=True, right_from=1) + tax_rows + "</table>" if tax_rows else ""}
{f'<table style="{table}">' + row([_("Date"), _("Payment"), _("Reference"), _("Amount")], head=True, right_from=3) + pays + "</table>" if pays else ""}
<table style="margin-left:auto;font-size:14px">{totals_html}</table>
{"".join(f'<p style="font-size:12px;color:#52525b">{esc(x)}</p>' for x in footer)}
</body></html>"""


def _attachment(number: str, html: str) -> tuple[dict, str]:
	safe = "".join(c if c.isalnum() or c in "-_" else "-" for c in number)
	try:
		from frappe.utils.pdf import get_pdf
		return {"fname": f"Invoice-{safe}.pdf", "fcontent": get_pdf(html)}, "pdf"
	except Exception:
		frappe.log_error(title="Invoice email: PDF not rendered, sending HTML")
		return {"fname": f"Invoice-{safe}.html", "fcontent": html.encode("utf-8")}, "html"


@frappe.whitelist(methods=["POST"])
@require_perm("Folio", "bill")
def send_invoice(folio: str, email: str | None = None):
	"""Email the closed invoice of a folio to the guest, as a PDF.

	email: where to send it; defaults to the guest's email. An address the
	desk types for a guest who had none is kept on the guest for next time.
	Only staff pressing Send calls this - nothing sends invoices on its own.
	"""
	from kamra.api import folio_invoice
	from kamra.guest_mail import _layout, email_ready, send_to_guest
	from kamra.savings import log_action

	doc = frappe.get_doc("Folio", folio)
	if not doc.invoice_number:
		frappe.throw(_("Close the bill first: only an issued invoice can be sent."))
	if not email_ready():
		frappe.throw(_("Email is not set up for this site yet."))
	inv = folio_invoice(folio)
	guest = inv.get("guest") or {}
	to = (email or guest.get("email") or "").strip()
	if not to:
		frappe.throw(_("This guest has no email address. Type one to send the invoice."))
	to = frappe.utils.validate_email_address(to, throw=True)

	prop = frappe.get_cached_doc("Property", doc.property)
	page = invoice_html(inv, _currency(doc.property))
	attachment, kind = _attachment(doc.invoice_number, page)
	name = guest.get("name") or _("Guest")
	body = _layout(
		prop, _("Your invoice from {0}").format(prop.property_name),
		[_("Hello {0},").format(name),
		 _("Thank you for staying with us. Your invoice {0} is attached.").format(
			doc.invoice_number)],
		footer=[_("Questions about this bill? Just reply to this email.")])
	send_to_guest(prop, to, _("Invoice {0} from {1}").format(
		doc.invoice_number, prop.property_name), body,
		reference_doctype="Folio", reference_name=doc.name,
		attachments=[attachment], now=True)

	gid = guest.get("guest_id")
	if gid and email and not guest.get("email"):
		frappe.db.set_value("Guest", gid, "email", to)
	log_action("send_invoice", "Folio", doc.name, doc.property, minutes_saved=2,
	           rationale=f"Invoice {doc.invoice_number} emailed to the guest")
	return {"sent_to": to, "attachment": kind}
