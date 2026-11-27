import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { cn } from "../../lib/utils"

/**
 * A neutral metric tile: label, big value, optional note and status chip.
 * No coloured or gradient backgrounds; blue only shows on hover when the
 * tile links somewhere. Pass already-translated text.
 */
export function KpiTile({
  label,
  value,
  note,
  status,
  icon,
  to,
  className,
}: {
  label: ReactNode
  value: ReactNode
  note?: ReactNode
  /** e.g. <StatusChip tone="warning">…</StatusChip> */
  status?: ReactNode
  icon?: ReactNode
  to?: string
  className?: string
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium text-zinc-500">
          {icon ? <span aria-hidden className="shrink-0 text-zinc-500">{icon}</span> : null}
          <span className="truncate">{label}</span>
        </span>
        {status}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">{value}</div>
      {note ? <div className="mt-1 text-xs text-zinc-500">{note}</div> : null}
    </>
  )
  const shell = cn(
    "flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-4",
    to && "transition-colors hover:border-brand-300",
    className,
  )
  return to ? (
    <Link to={to} className={shell}>
      {inner}
    </Link>
  ) : (
    <div className={shell}>{inner}</div>
  )
}
