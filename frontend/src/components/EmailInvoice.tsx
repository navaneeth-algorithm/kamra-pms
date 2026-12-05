import { useState } from "react"
import { Loader2, Mail } from "lucide-react"
import { call } from "../lib/api"
import { serverError } from "../lib/resource"
import { useT } from "../lib/i18n"
import { cn } from "../lib/utils"
import { Button } from "./ui/button"

/**
 * Email an issued invoice to the guest. Nothing goes out on its own: staff
 * open this, check or type the address, and press Send.
 */
export default function EmailInvoice(props: {
  folio: string
  defaultEmail?: string | null
  compact?: boolean
}) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState(props.defaultEmail ?? "")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      const out = await call<{ sent_to: string }>("kamra.invoice_mail.send_invoice", {
        folio: props.folio,
        email: email.trim() || null,
      })
      setDone(out.sent_to)
      setOpen(false)
    } catch (e) {
      setError(serverError(e))
    } finally {
      setBusy(false)
    }
  }

  const trigger = props.compact ? (
    <button
      type="button"
      className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
      onClick={() => setOpen((o) => !o)}
    >
      <Mail className="size-4" aria-hidden />
      {t("Email invoice")}
    </button>
  ) : (
    <Button variant="outline" onClick={() => setOpen((o) => !o)}>
      <Mail className="size-4" aria-hidden />
      {t("Email invoice")}
    </Button>
  )

  return (
    <span className={cn("inline-flex flex-col gap-1", props.compact ? "" : "align-top")}>
      {trigger}
      {done && !open && (
        <span className="text-xs text-emerald-700">{t("Invoice emailed to {email}", { email: done })}</span>
      )}
      {open && (
        <form
          className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white p-2"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <input
            type="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={props.defaultEmail === undefined ? t("Leave empty to use the email on file") : t("Guest's email")}
            aria-label={t("Guest's email")}
            className="min-w-52 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-sm"
          />
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {t("Send")}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("Cancel")}
          </Button>
          {error && <span className="w-full text-xs text-rose-700">{error}</span>}
        </form>
      )}
    </span>
  )
}
