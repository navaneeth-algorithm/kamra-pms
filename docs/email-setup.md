# Email setup (self-hosted)

Kamra uses Frappe's built-in email stack — no custom mailer to maintain.
You need one **outgoing** account (confirmations, invoices, briefings) and
optionally an **incoming** one (replies → Frappe inbox).

## 1. Get SMTP credentials

Any provider works: Zoho CPaaS (formerly ZeptoMail), Amazon SES, Zoho
Mail, Google Workspace, Mailgun, Postmark, or your hotel's existing mail
host. You need: SMTP host, port (587 STARTTLS typical), username,
password/app-password.

For guest mail (confirmations, check-in links, invoices) a transactional
service such as **Zoho CPaaS** is the better fit than a mailbox:

1. Sign up at zoho.in/cpaas (India data centre) and buy email credits.
2. **Domains → Add domain**, then add the DKIM and CNAME records it shows
   to your domain's DNS and wait for it to verify.
3. **Agents → SMTP**: copy the SMTP server, port (587),
   username and password into the Email Account below. The sending address
   must be on the verified domain, e.g. `stays@yourdomain.com`.

On Frappe Cloud the desk is the same site: `https://your-site/app`.

## 2. Create the Email Account

Frappe Desk (`https://your-site/app`) → **Email Account → New**:

- Email address: `frontdesk@yourhotel.com`
- Enable **Outgoing**, set SMTP server/port/credentials
- Tick **Default Outgoing** (one account must have this)
- Optional: enable Incoming (IMAP) to capture replies

Send a test from **Email Account → Send Test Email**.

## 3. Deliverability (do not skip)

Add SPF, DKIM and DMARC DNS records for the sending domain — without
them, booking confirmations land in spam. Your SMTP provider documents
the exact records.

## 4. What sends email

- **Booking confirmation** to the guest, with their online check-in
  link, when a booking is confirmed (Settings → Front Desk → Arrivals →
  *Email the guest when a booking is confirmed*; on by default; OTA guests
  are confirmed by the OTA)
- **Check-in link reminder** each morning for guests arriving soon (Settings
  → Front Desk → Arrivals → *Send pre-check-in links automatically*): by
  email, or WhatsApp when the guest has no email. The desk can also send it
  from the arrivals list (*email check-in link*)
- **Invoice to the guest**, only when staff press *Email invoice* (at
  check-out next to *View or print*, or on the bill). It goes as a PDF; the
  address defaults to the guest's email and an address typed for a guest
  with none is kept for next time
- Guest emails show the hotel's name as the sender and replies go to the
  hotel's own email (Settings → Property → email), so several hotels can
  share one sending account

- Booking/invoice emails you trigger from documents (Print → Email)
- Frappe Notifications (configure under **Notification** for events like
  new Website bookings or SLA breaches)
- Scheduled digests — the owner briefing API can be wired to a daily
  email via a small Notification/Auto Email Report

Queue monitoring: **Email Queue** doctype shows sent/failed messages;
the scheduler must be enabled for background sending.
