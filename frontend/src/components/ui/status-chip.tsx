import type { ReactNode } from "react"
import { cn } from "../../lib/utils"

/**
 * One status indicator for the whole app. Tones map to meaning, not to a
 * module: green = done/ready, amber = needs attention, red = problem,
 * blue = in progress/info, grey = neutral. Text colours pass WCAG AA in
 * light and dark mode (dark mode remaps these shades in index.css).
 * Pass an already-translated label.
 */
export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral"

const tones: Record<StatusTone, { chip: string; dot: string }> = {
  success: { chip: "border-emerald-200 bg-emerald-50 text-emerald-800", dot: "bg-emerald-600" },
  warning: { chip: "border-amber-200 bg-amber-50 text-amber-800", dot: "bg-amber-600" },
  danger: { chip: "border-rose-200 bg-rose-50 text-rose-700", dot: "bg-rose-600" },
  info: { chip: "border-brand-200 bg-brand-50 text-brand-800", dot: "bg-brand-600" },
  neutral: { chip: "border-zinc-200 bg-zinc-100 text-zinc-700", dot: "bg-zinc-500" },
}

export function StatusChip({
  tone = "neutral",
  dot = true,
  className,
  children,
}: {
  tone?: StatusTone
  /** Show the leading dot, so the status is not told by colour alone. */
  dot?: boolean
  className?: string
  children: ReactNode
}) {
  const t = tones[tone]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium",
        t.chip,
        className,
      )}
    >
      {dot ? <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", t.dot)} /> : null}
      {children}
    </span>
  )
}
