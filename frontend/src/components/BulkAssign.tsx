import { useState, type ReactNode } from "react"
import { UserPlus } from "lucide-react"
import { Sheet } from "./ui/sheet"
import { Button } from "./ui/button"
import { serverError } from "../lib/resource"
import { useT } from "../lib/i18n"
import { runEach, type BulkAction, type BulkOutcome } from "./ui/row-selection"

export type Person = { user: string; name: string }

/**
 * "Assign to" for the ticked rows of a list: a side form to pick one
 * person, then each row is handed over through the screen's own one-at-a-
 * time call, so the server checks each. Render `form` once in the screen.
 */
export function useBulkAssign<R>({ people, assign, describe, hidden, after }: {
  /** Who the rows can go to. */
  people: () => Promise<Person[]>
  /** Hands one row to the picked user. */
  assign: (row: R, user: string) => Promise<unknown>
  describe: (row: R) => { key: string; label: string }
  hidden?: boolean
  /** After the run, e.g. reload the list. */
  after?: () => void
}): { action: BulkAction<R>; form: ReactNode } {
  const { t } = useT()
  const [open, setOpen] = useState<{ rows: R[]; done: (o: BulkOutcome[] | null) => void } | null>(null)
  const [staff, setStaff] = useState<Person[] | null>(null)
  const [user, setUser] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = (out: BulkOutcome[] | null) => {
    open?.done(out)
    setOpen(null)
  }
  async function save() {
    if (!open || !user) return
    setBusy(true)
    try {
      const out = await runEach(open.rows, describe, (r) => assign(r, user), serverError)
      after?.()
      close(out)
    } finally {
      setBusy(false)
    }
  }

  const action: BulkAction<R> = {
    key: "assign",
    label: t("Assign to"),
    icon: <UserPlus className="size-4" aria-hidden />,
    kind: "change",
    hidden,
    // the form asks first: its button names the count
    run: (rows) => new Promise<BulkOutcome[] | null>((done) => {
      setUser("")
      setError(null)
      setOpen({ rows, done })
      people().then(setStaff).catch((e) => {
        setStaff([])
        setError(serverError(e))
      })
    }),
  }

  const form = open ? (
    <Sheet
      title={t("Assign {n} selected", { n: open.rows.length })}
      description={t("Hands every ticked row to one person.")}
      onClose={() => close(null)}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => close(null)}>{t("Cancel")}</Button>
          <Button disabled={busy || !user} onClick={() => void save()}>
            {busy ? t("Saving…") : t("Assign {n}", { n: open.rows.length })}
          </Button>
        </div>
      }
    >
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-zinc-700">{t("Assign to")}</span>
        <select
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-brand-600"
          value={user}
          onChange={(e) => setUser(e.target.value)}
          disabled={!staff}
        >
          <option value="">{staff ? t("Pick a person") : t("Loading…")}</option>
          {(staff ?? []).map((p) => (
            <option key={p.user} value={p.user}>{p.name}</option>
          ))}
        </select>
      </label>
      {error && (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      )}
    </Sheet>
  ) : null

  return { action, form }
}
