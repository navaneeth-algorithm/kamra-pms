import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { cn } from "../../lib/utils"
import { t as translate, useUILanguage } from "../../lib/i18n"

export type Crumb = { label: ReactNode; to?: string }

/**
 * Standard page top: breadcrumb, title, optional description, and an action
 * row on the right. Pass already-translated labels; the last crumb is the
 * current page and is not a link.
 */
export function PageHeader({
  title,
  description,
  crumbs,
  actions,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  crumbs?: Crumb[]
  actions?: ReactNode
  className?: string
}) {
  useUILanguage()
  return (
    <header className={cn("mb-4 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {crumbs && crumbs.length > 0 ? (
          <nav aria-label={translate("Breadcrumb")} className="mb-1">
            <ol className="flex flex-wrap items-center gap-1 text-xs text-zinc-500">
              {crumbs.map((c, i) => {
                const last = i === crumbs.length - 1
                return (
                  <li key={i} className="flex items-center gap-1">
                    {c.to && !last ? (
                      <Link to={c.to} className="hover:text-brand-700 hover:underline">
                        {c.label}
                      </Link>
                    ) : (
                      <span aria-current={last ? "page" : undefined} className={last ? "text-zinc-700" : undefined}>
                        {c.label}
                      </span>
                    )}
                    {!last ? <ChevronRight aria-hidden className="size-3 rtl:rotate-180" /> : null}
                  </li>
                )
              })}
            </ol>
          </nav>
        ) : null}
        <h1 className="truncate text-xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {description ? <p className="mt-0.5 text-sm text-zinc-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
