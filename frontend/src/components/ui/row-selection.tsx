import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { ChevronDown, Download } from "lucide-react"
import { t as translate, useUILanguage } from "../../lib/i18n"

/** Something a screen can do with the ticked rows. Only read-only actions
 *  (export, print) belong here for now: anything that changes or deletes
 *  records in bulk waits for its own decision. */
export type BulkAction<R> = {
  key: string
  /** Menu text, already translated. */
  label: string
  icon?: ReactNode
  run: (rows: R[]) => void | Promise<void>
}

/** Ticked rows of a list, kept by row key. Sorting and client-side filters
 *  keep the ticks of the rows still shown; a new data set (another tab, day,
 *  search or server filter, named in `resetOn`) starts with nothing ticked.
 *  A property switch remounts the screen, which clears it too. */
export function useRowSelection<R>(rows: R[], rowKey: (r: R) => string, resetOn: unknown[]) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set())
  const reset = JSON.stringify(resetOn)
  useEffect(() => setPicked(new Set()), [reset])

  const selected = rows.filter((r) => picked.has(rowKey(r)))
  const isSelected = (r: R) => picked.has(rowKey(r))
  const toggle = (r: R) => {
    const k = rowKey(r)
    setPicked((p) => {
      const next = new Set(p)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })
  }
  /** Header box state over the rows on screen (this page). */
  const state = (onScreen: R[]): "none" | "some" | "all" => {
    const n = onScreen.filter(isSelected).length
    return n === 0 ? "none" : n === onScreen.length ? "all" : "some"
  }
  /** Ticks every row on screen, or unticks them when all are ticked. */
  const toggleAll = (onScreen: R[]) => {
    const all = state(onScreen) === "all"
    setPicked((p) => {
      const next = new Set(p)
      for (const r of onScreen) {
        if (all) next.delete(rowKey(r))
        else next.add(rowKey(r))
      }
      return next
    })
  }
  const clear = () => setPicked(new Set())
  return { selected, isSelected, toggle, state, toggleAll, clear }
}

/** A tick box for a row or for the header (with the part-ticked state).
 *  Clicks stop here so a clickable row does not open. */
export function SelectBox({ checked, indeterminate = false, onChange, label }: {
  checked: boolean
  indeterminate?: boolean
  onChange: () => void
  /** Already translated, for screen readers. */
  label: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return (
    <input
      ref={ref}
      type="checkbox"
      className="size-4 cursor-pointer align-middle accent-brand-600"
      checked={checked}
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
    />
  )
}

/** The built-in first action: the ticked rows as CSV, through the screen's
 *  own export. */
export function exportSelectedAction<R>(exportRows: (rows: R[]) => void): BulkAction<R> {
  return {
    key: "export-selected",
    label: translate("Export selected"),
    icon: <Download className="size-4" aria-hidden />,
    run: exportRows,
  }
}

/** "N selected · Clear · Actions ▾", for a page or table header. Shows
 *  nothing while no row is ticked (the live region stays, so a screen
 *  reader hears the count change). */
export function SelectionActions<R>({ selected, onClear, actions }: {
  selected: R[]
  onClear: () => void
  actions: BulkAction<R>[]
}) {
  useUILanguage()
  const n = selected.length
  return (
    <div className="flex items-center gap-2 empty:hidden" role="status" aria-live="polite">
      {n > 0 ? (
        <>
          <span className="whitespace-nowrap text-sm font-medium text-zinc-700">
            {translate("{n} selected", { n })}
          </span>
          <button type="button" onClick={onClear}
            className="rounded text-sm text-brand-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
            aria-label={translate("Clear selection")}>
            {translate("Clear")}
          </button>
          {actions.length ? <ActionsMenu rows={selected} actions={actions} /> : null}
        </>
      ) : null}
    </div>
  )
}

function ActionsMenu<R>({ rows, actions }: { rows: R[]; actions: BulkAction<R>[] }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (!open) return
    items.current[0]?.focus()
    const away = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", away)
    return () => document.removeEventListener("mousedown", away)
  }, [open])

  const close = () => {
    setOpen(false)
    button.current?.focus()
  }
  const onKey = (e: KeyboardEvent) => {
    const list = items.current.filter(Boolean) as HTMLButtonElement[]
    const at = list.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === "Escape") {
      e.preventDefault()
      close()
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      const step = e.key === "ArrowDown" ? 1 : -1
      list[(at + step + list.length) % list.length]?.focus()
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault()
      list[e.key === "Home" ? 0 : list.length - 1]?.focus()
    } else if (e.key === "Tab") {
      setOpen(false)
    }
  }

  return (
    <div className="relative" ref={wrap}>
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}>
        {translate("Actions")}
        <ChevronDown className="size-3.5" aria-hidden />
      </button>
      {open ? (
        <div role="menu" aria-label={translate("Actions")} onKeyDown={onKey}
          className="absolute end-0 z-30 mt-1 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl">
          {actions.map((a, i) => (
            <button key={a.key} type="button" role="menuitem" tabIndex={-1}
              ref={(el) => { items.current[i] = el }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-sm text-zinc-700 hover:bg-zinc-50 focus:bg-zinc-100 focus:outline-none"
              onClick={() => {
                close()
                void a.run(rows)
              }}>
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
