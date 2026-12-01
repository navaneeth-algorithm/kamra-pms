/*  The alert switches, in the account menu: notifications on or off,
    the notification sound on or off, and the POS and kitchen sound on its
    own. Kept on this device. "Test sound" plays the file whatever the
    switches say, which also unlocks audio in the browser. */

import { useState } from "react"
import { Bell, BellOff, ChevronDown } from "lucide-react"
import { usePref, type Pref } from "../lib/notifications"
import { previewSound } from "../lib/sound"
import { useT, t as translate, useUILanguage } from "../lib/i18n"
import { cn } from "../lib/utils"


function Switch({ pref, title, hint, disabled }: {
  pref: Pref; title: string; hint: string; disabled?: boolean
}) {
  useUILanguage()
  const [on, set] = usePref(pref)
  return (
    <label className={cn("flex items-start gap-2.5 py-1.5", disabled && "opacity-50")}>
      <input type="checkbox" role="switch" className="mt-0.5 size-4 accent-brand-600"
        checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-zinc-800">{translate(title)}</span>
        <span className="block text-xs text-zinc-500">{translate(hint)}</span>
      </span>
    </label>
  )
}

/** "Alerts and sound" as an account-menu item; a tap opens the switches
 *  in place, under it. `itemClassName` is the menu's own item style. */
export default function AlertSettings({ itemClassName }: { itemClassName?: string }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const [notify] = usePref("notify")
  return (
    <div>
      <button type="button" role="menuitem" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={itemClassName ?? "flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"}>
        {notify ? <Bell className="size-4 shrink-0 text-zinc-500" aria-hidden /> : <BellOff className="size-4 shrink-0 text-zinc-500" aria-hidden />}
        <span className="min-w-0 flex-1 text-start">{t("Alerts and sound")}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-zinc-400 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="mx-1 mb-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2">
          <Switch pref="notify" title={t("Notifications")}
            hint={t("An alert on screen when a booking, ticket or laundry order comes in.")} />
          <Switch pref="sound" disabled={!notify} title={t("Notification sound")}
            hint={t("Play a sound with those alerts.")} />
          <Switch pref="pos" title={t("POS and kitchen sound")}
            hint={t("A sound for new orders at the kitchen. Separate from the rest.")} />
          <button type="button" onClick={previewSound}
            className="mt-1 text-xs font-medium text-brand-700 hover:underline">
            {t("Test sound")}
          </button>
          <p className="mt-2 text-xs text-zinc-400">{t("These apply to this device only.")}</p>
        </div>
      )}
    </div>
  )
}
