import { lazy, Suspense, useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  Globe,
  IndianRupee,
  KeyRound,
  LayoutGrid,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings as SettingsIcon,
  Sun,
  UserRound,
  X,
} from "lucide-react"
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import UpdateNag from "./components/UpdateNag"
import ErrorBoundary from "./components/ErrorBoundary"
import SetupNag from "./components/SetupNag"
import { Avatar } from "./components/ui/avatar"
import { Button } from "./components/ui/button"
import {
  appForPath,
  itemForPath,
  useConnectedApps,
  itemVisible,
  visibleApps,
  type AppDef,
  type AppNavItem,
} from "./lib/apps"
import ConnectedAppIcon from "./components/ConnectedAppIcon"
import {
  call,
  enabledModules,
  getCurrentProperty,
  myProperties,
  setCurrentProperty,
  type PropertyRow,
} from "./lib/api"
import { asset } from "./lib/asset"
import { useAuth } from "./lib/auth"
import { subscribeRealtime } from "./lib/realtime"
import { getTheme, setTheme } from "./lib/theme"
import { setLang } from "./lib/dir"
import { useOfferedLanguages, useT } from "./lib/i18n"
import { loadLocale } from "./lib/money"
import { cn } from "./lib/utils"
import { useKiosk } from "./lib/kiosk"
import { getSiteInfo, versionLabel } from "./lib/siteInfo"
import AlertSettings from "./components/AlertSettings"
import NotificationHost from "./components/NotificationHost"
import NotificationBell from "./components/NotificationBell"


// On-demand UI kept out of the entry chunk: the booking dialog opens on
// request; the palette and help panel load right after the shell paints.
const BookingDialog = lazy(() =>
  import("./components/BookingDialog").then((m) => ({ default: m.BookingDialog })),
)
const CommandPalette = lazy(() =>
  import("./components/CommandPalette").then((m) => ({ default: m.CommandPalette })),
)
const HelpPanel = lazy(() => import("./components/HelpPanel"))

export interface BookingInitial {
  room_type?: string
  /** a specific room (a vacant tape chart cell); used while room_type matches */
  room?: string
  room_number?: string
  date?: string
  guest?: string
  guest_name?: string
  phone?: string
  stays?: number
  adults?: number
  children?: number
  walkIn?: boolean
}

export interface ShellContext {
  refreshKey: number
  canBook: boolean
  openBooking: (initial: BookingInitial) => void
  /** The property's enabled_modules (empty = all; undefined while loading) -
   *  the same filter the sidebar and MCP apply. */
  modules?: string[]
}

// fallback for Reservation: Handle Stays (kamra.api.create_booking / walk_in)
const BOOKING_ROLES = [
  "Front Desk",
  "Kamra Agent",
  "Hotel Admin",
  "System Manager",
  "Administrator",
]

function SearchShortcut() {
  const { t } = useT()
  const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform)
  const combo = isMac ? "⌘K" : "Ctrl+K"
  return (
    <button
      onClick={() => window.dispatchEvent(new Event("kamra:open-palette"))}
      title={t("Search: find a guest or booking, or jump anywhere - press {combo}", { combo: isMac ? "⌘ Command" : "Ctrl" + " + K" })}
      aria-label={t("Open search")}
      className="flex w-full items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
    >
      <Search className="size-4 shrink-0" aria-hidden />
      <span className="truncate whitespace-nowrap">{t("Search guests, bookings, screens, settings…")}</span>
      <kbd className="ml-auto hidden rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-xs font-semibold text-zinc-500 md:inline">
        {combo}
      </kbd>
    </button>
  )
}

/** Account menu: theme, language, profile, settings, sign out — keeps the top bar quiet. */
function AccountMenu({
  user,
  onSignOut,
}: {
  user: string
  onSignOut: () => void
}) {
  const { t, lang } = useT()
  const langs = useOfferedLanguages()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  )
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("mousedown", onDown)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("mousedown", onDown)
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  const go = (to: string) => {
    setOpen(false)
    navigate(to)
  }

  const itemCls =
    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50"

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("Account menu")}
        aria-expanded={open}
        aria-haspopup="menu"
        title={user}
        className="inline-flex max-w-[11rem] items-center gap-1.5 rounded-lg px-1.5 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      >
        <Avatar name={user} className="size-7 text-xs" />
        <span className="hidden min-w-0 truncate text-xs font-medium sm:inline">
          {user}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-zinc-400" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 top-10 z-50 w-56 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg ring-1 ring-black/5"
        >
          <p className="truncate px-2.5 py-1.5 text-xs font-medium text-zinc-500">
            {user}
          </p>
          <div className="my-1 border-t border-zinc-100" />
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => {
              setTheme(dark ? "light" : "dark")
              setDark(!dark)
            }}
          >
            {dark ? (
              <Sun className="size-4 shrink-0 text-zinc-500" aria-hidden />
            ) : (
              <Moon className="size-4 shrink-0 text-zinc-500" aria-hidden />
            )}
            <span className="min-w-0 flex-1 text-start">
              {dark ? t("Switch to light mode") : t("Switch to dark mode")}
            </span>
            {getTheme() === "system" ? (
              <span className="text-xs text-zinc-400">{t("System")}</span>
            ) : null}
          </button>
          <label className={cn(itemCls, "cursor-pointer")} title={t("Language")}>
            <Globe className="size-4 shrink-0 text-zinc-500" aria-hidden />
            <select
              aria-label={t("Language")}
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="min-w-0 flex-1 cursor-pointer bg-transparent text-sm text-zinc-700 outline-none"
            >
              {langs.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => go("/settings/appearance")}
          >
            <UserRound className="size-4 shrink-0 text-zinc-500" aria-hidden />
            {t("Profile")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => go("/settings/general")}
          >
            <SettingsIcon className="size-4 shrink-0 text-zinc-500" aria-hidden />
            {t("Settings")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => go("/update-password")}
          >
            <KeyRound className="size-4 shrink-0 text-zinc-500" aria-hidden />
            {t("Change password")}
          </button>
          <div className="my-1 border-t border-zinc-100" />
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
          >
            <LogOut className="size-4 shrink-0 text-zinc-500" aria-hidden />
            {t("Sign out")}
          </button>
        </div>
      )}
    </div>
  )
}

/** The left rail: every module this user can reach, icon and label; the
 *  active one in brand blue. Collapses to icons (always icons below lg).
 *  Connected apps and the full launcher sit at its foot. */
function ModuleRail({
  apps,
  current,
  collapsed,
  onToggle,
  brand,
  drawer = false,
}: {
  apps: AppDef[]
  current?: AppDef
  collapsed: boolean
  onToggle?: () => void
  brand?: React.ReactNode
  /** inside the phone drawer: always icon + small label, no collapse */
  drawer?: boolean
}) {
  const { t } = useT()
  const navigate = useNavigate()
  const connected = useConnectedApps()
  const wide = !drawer && !collapsed
  const go = (app: AppDef) => {
    const first = app.items.find((i) => i.to && !i.settings)
    if (first?.to) navigate(first.to, { state: { app: app.id } })
  }
  const label = (text: string) =>
    drawer ? (
      <span className="line-clamp-2 block max-w-full break-words text-[0.65rem] font-medium leading-tight">{text}</span>
    ) : (
      <span className={cn("min-w-0 truncate", wide ? "hidden lg:inline" : "sr-only")}>{text}</span>
    )
  const rowCls = (active: boolean) =>
    cn(
      "flex w-full items-center rounded-lg text-sm font-medium transition-colors",
      drawer ? "flex-col gap-1 px-1 py-2 text-center" : "gap-2.5 px-2.5 py-2",
      !drawer && wide && "lg:justify-start",
      !drawer && "justify-center",
      active ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
    )
  return (
    <div className="flex h-full min-h-0 flex-col">
      {brand ? <div className="mb-4">{brand}</div> : null}
      <nav aria-label={t("Modules")} className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {apps.map((app) => {
          const active = app.id === current?.id
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => go(app)}
              title={t(app.name)}
              aria-current={active ? "page" : undefined}
              className={rowCls(active)}
            >
              <app.icon
                className={cn("size-4 shrink-0", active ? "text-brand-600" : "text-zinc-400")}
                strokeWidth={1.75}
                aria-hidden
              />
              {label(t(app.name))}
            </button>
          )
        })}
        {connected.length > 0 && <div className="my-2 border-t border-zinc-100" />}
        {connected.map((app) => (
          <a
            key={app.app_id}
            href={app.url}
            target="_blank"
            rel="noreferrer"
            title={app.name}
            className={rowCls(false)}
          >
            <span className="flex size-4 shrink-0 items-center justify-center text-zinc-400">
              <ConnectedAppIcon src={app.icon} />
            </span>
            {label(app.name)}
          </a>
        ))}
      </nav>
      <div className="mt-2 space-y-0.5 border-t border-zinc-100 pt-2">
        <NavLink to="/apps" title={t("View all apps")} className={({ isActive }) => rowCls(isActive)}>
          <LayoutGrid className="size-4 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden />
          {label(t("View all apps"))}
        </NavLink>
        {onToggle && !drawer ? (
          <button
            type="button"
            onClick={onToggle}
            title={collapsed ? t("Expand menu") : t("Collapse menu")}
            aria-label={collapsed ? t("Expand menu") : t("Collapse menu")}
            aria-expanded={!collapsed}
            className={cn(rowCls(false), "hidden lg:flex")}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4 shrink-0 text-zinc-400 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
            ) : (
              <PanelLeftClose className="size-4 shrink-0 text-zinc-400 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
            )}
            {label(collapsed ? t("Expand menu") : t("Collapse menu"))}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default function AppShell() {
  const { user, roles, can, allowed, signOut } = useAuth()
  const { t } = useT()
  const location = useLocation()
  const navigate = useNavigate()
  const [booking, setBooking] = useState<BookingInitial | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [properties, setProperties] = useState<PropertyRow[]>([])
  const [property, setProperty] = useState(getCurrentProperty())
  const [demoMode, setDemoMode] = useState(false)
  const [build, setBuild] = useState<string | null>(null)
  // co-branding: the hotel's name and logo on top, Kamra PMS kept beneath
  const [brand, setBrand] = useState<{ name: string | null; logo: string | null }>({ name: null, logo: null })
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    getSiteInfo().then((info) => {
      setBuild(versionLabel(info))
      setBrand({ name: info.brand_name ?? null, logo: info.brand_logo ?? null })
      document.title = info.brand_name ? `${info.brand_name} · Kamra PMS` : "Kamra PMS"
    })
  }, [])

  // Phone drawer: close when the route changes (tap a nav link).
  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!navOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [navOpen])

  useEffect(() => {
    myProperties().then((props) => {
      setProperties(props)
      if (props.length === 0) {
        // Fresh install / Frappe Cloud: force setup wizard, not empty Desk.
        if (
          location.pathname !== "/setup" &&
          !location.pathname.startsWith("/setup/")
        ) {
          navigate("/setup", { replace: true })
        }
        return
      }
      if (!props.some((p) => p.name === getCurrentProperty())) {
        setCurrentProperty(props[0].name)
        setProperty(props[0].name)
      }
    })
    call<{ demo_mode: boolean }>("kamra.public_api.site_info")
      .then((info) => setDemoMode(info.demo_mode))
      .catch(() => setDemoMode(false))
  }, [location.pathname, navigate])

  useEffect(() => subscribeRealtime(() => setRefreshKey((k) => k + 1)), [])

  // currency symbol + number locale follow the property's country pack
  useEffect(() => {
    loadLocale().then(() => setRefreshKey((k) => k + 1))
  }, [property])

  function switchProperty(name: string) {
    setCurrentProperty(name)
    setProperty(name)
  }
  // a screen can switch the property too (the owner view on a phone)
  useEffect(() => {
    const on = (e: Event) => setProperty((e as CustomEvent<string>).detail)
    window.addEventListener("kamra:property", on)
    return () => window.removeEventListener("kamra:property", on)
  }, [])

  // which parts of the product this property runs - undefined until it
  // answers, so nothing flashes in and then disappears
  const [modules, setModules] = useState<string[] | undefined>(undefined)
  useEffect(() => {
    const load = () =>
      enabledModules()
        .then(setModules)
        .catch(() => setModules(undefined))
    load()
    // Settings → Modules switches one on or off without a reload
    window.addEventListener("kamra:modules-changed", load)
    return () => window.removeEventListener("kamra:modules-changed", load)
  }, [property])

  const apps = visibleApps(roles, modules, can)
  // the app the desk was last in, kept across reloads of a shared page
  const lastApp = useRef<string | undefined>(
    (() => {
      try {
        return sessionStorage.getItem("kamra:app") ?? undefined
      } catch {
        return undefined
      }
    })(),
  )
  // the switcher / launcher / palette name the app they open (state.app)
  const routeApp = appForPath(
    location.pathname, apps,
    (location.state as { app?: string } | null)?.app ?? lastApp.current,
  )
  const currentApp = apps.some((a) => a.id === routeApp.id) ? routeApp : apps[0]
  useEffect(() => {
    if (!currentApp) return
    lastApp.current = currentApp.id
    try {
      sessionStorage.setItem("kamra:app", currentApp.id)
    } catch {
      /* private window: the app still follows the page */
    }
  }, [currentApp])
  const floor = location.pathname === "/pos" || location.pathname === "/kitchen"
  const { on: kiosk } = useKiosk()
  const canBook = allowed("Reservation", "handle_stays", BOOKING_ROLES)

  const visible = (currentApp?.items ?? []).filter(
    (item) => itemVisible(item, roles, can),
  )
  // the module's settings page(s) sit at the foot of its sub-menu
  const items = visible.filter((item) => !item.settings)
  const settingsItems = visible.filter((item) => item.settings)

  // the rail: labelled at lg+, or icons only when collapsed (remembered)
  const [railCollapsed, setRailCollapsed] = useState(() => {
    try {
      return localStorage.getItem("kamra:rail") === "collapsed"
    } catch {
      return false
    }
  })
  const toggleRail = () =>
    setRailCollapsed((c) => {
      try {
        localStorage.setItem("kamra:rail", c ? "open" : "collapsed")
      } catch {
        /* private window: the rail still toggles for this visit */
      }
      return !c
    })

  // Module > Group > Page, straight from the registry
  const pageItem = itemForPath(location.pathname, currentApp)
  const crumbs = (() => {
    if (!currentApp) return []
    const first = currentApp.items.find((i) => i.to && !i.settings && itemVisible(i, roles, can))
    const out: { label: string; to?: string }[] = [
      { label: t(currentApp.name), to: first?.to },
    ]
    if (pageItem) {
      const page = t(pageItem.label)
      const group = pageItem.settings ? t("Settings") : pageItem.group ? t(pageItem.group) : null
      if (group && group !== page && group !== out[0].label) out.push({ label: group })
      if (page !== out[out.length - 1].label) out.push({ label: page, to: pageItem.to })
    }
    return out
  })()
  const breadcrumb =
    crumbs.length > 1 ? (
      <nav aria-label={t("Breadcrumb")} className="mb-3 hidden sm:block">
        <ol className="flex flex-wrap items-center gap-1 text-xs text-zinc-500">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1
            const here = last && c.to === location.pathname
            return (
              <li key={i} className="flex items-center gap-1">
                {c.to && !here ? (
                  <NavLink to={c.to} className="hover:text-brand-700 hover:underline">
                    {c.label}
                  </NavLink>
                ) : (
                  <span aria-current={here ? "page" : undefined} className={last ? "text-zinc-700" : undefined}>
                    {c.label}
                  </span>
                )}
                {!last ? <ChevronRight aria-hidden className="size-3 rtl:rotate-180" /> : null}
              </li>
            )
          })}
        </ol>
      </nav>
    ) : null

  const renderItem = (item: AppNavItem) =>
    item.href ? (
      <a
        key={item.href}
        href={item.href}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
      >
        <item.icon className="size-4 shrink-0" aria-hidden />
        <span className="truncate" title={t(item.label)}>{t(item.label)}</span>
      </a>
    ) : item.featured ? (
      <NavLink
        key={item.to}
        to={item.to!}
        className={({ isActive }) =>
          cn(
            "my-1 flex items-center gap-2.5 rounded-lg border px-2 py-1.5 text-sm font-semibold transition-colors",
            isActive
              ? "border-brand-700 bg-brand-600 text-white shadow-sm"
              : "border-brand-100 bg-gradient-to-r from-brand-50 to-white text-brand-800 hover:border-brand-200 hover:from-brand-100",
          )
        }
      >
        {({ isActive }) => (
          <>
            <span className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md",
              isActive ? "bg-white/20 text-white" : "bg-brand-600 text-white",
            )}>
              <item.icon className="size-3.5" aria-hidden />
            </span>
            <span className="truncate" title={t(item.label)}>{t(item.label)}</span>
            <span className={cn(
              "ml-auto rounded-full px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide",
              isActive ? "bg-white/20 text-white" : "bg-brand-100 text-brand-700",
            )}>{t("AI")}</span>
          </>
        )}
      </NavLink>
    ) : (
      <NavLink
        key={item.to}
        to={item.to!}
        end={item.to === "/"}
        className={({ isActive }) =>
          cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium",
            isActive
              ? "bg-brand-50 text-brand-700"
              : "text-zinc-600 hover:bg-zinc-100",
          )
        }
      >
        <item.icon className="size-4 shrink-0" aria-hidden />
        <span className="truncate" title={t(item.label)}>{t(item.label)}</span>
      </NavLink>
    )

  const navGroups = (() => {
    const groups: { label?: string; items: typeof items }[] = []
    for (const item of items) {
      const g = item.group
      const last = groups[groups.length - 1]
      if (!last || last.label !== g) {
        groups.push({ label: g, items: [item] })
      } else {
        last.items.push(item)
      }
    }
    const blocks = groups.map((g, gi) => (
      <div key={g.label ?? `ungrouped-${gi}`} className={gi > 0 ? "mt-3" : undefined}>
        {g.label ? (
          <div className="mb-1 px-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
            {t(g.label)}
          </div>
        ) : null}
        <div className="space-y-0.5">{g.items.map(renderItem)}</div>
      </div>
    ))
    if (settingsItems.length)
      blocks.push(
        <div key="module-settings" className="mt-3 space-y-0.5 border-t border-zinc-100 pt-3">
          {settingsItems.map(renderItem)}
        </div>,
      )
    return blocks
  })()

  // the brand heads the rail: the mark always, the name only when the
  // rail shows labels (lg+, not collapsed)
  const navBrand = (wordmark: boolean) => (
    <NavLink
      to="/"
      end
      aria-label={t("Home")}
      title={brand.name ?? "Kamra PMS"}
      className={cn(
        "flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
        wordmark ? "justify-center lg:justify-start lg:px-1" : "justify-center",
      )}
    >
      <img src={brand.logo || asset("kamra-mark.svg")} alt="" className="size-7 shrink-0 object-contain" aria-hidden />
      {!wordmark ? null : brand.name ? (
        <span className="hidden min-w-0 leading-tight lg:block">
          <span className="block truncate text-sm font-semibold text-zinc-900">{brand.name}</span>
          <span className="block text-xs font-semibold tracking-[0.2em] text-brand-600">KAMRA PMS</span>
        </span>
      ) : (
        <span className="hidden whitespace-nowrap text-lg font-semibold tracking-tight text-zinc-900 lg:inline">
          kamra
          <span className="ml-1 align-middle text-xs font-semibold tracking-[0.2em] text-brand-600">
            PMS
          </span>
        </span>
      )}
    </NavLink>
  )

  const navAppLabel = currentApp ? (
    <div className="mb-2 flex min-h-7 items-center gap-2 rounded-lg px-2">
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-md",
          currentApp.tint,
        )}
      >
        <currentApp.icon className="size-3.5" aria-hidden />
      </span>
      <span className="text-sm font-semibold text-zinc-800">
        {t(currentApp.name)}
      </span>
    </div>
  ) : null

  const navFooter = (
    <>
      <div className="mt-auto pt-6">
        <AlertSettings />
      </div>
      {build ? (
        <p
          className="px-2.5 pt-2 text-xs text-zinc-400"
          title={t("The Kamra version this site is running")}
        >
          Kamra v{build}
        </p>
      ) : null}
    </>
  )

  return (
    // Floor pages (POS / Kitchen) get a bounded frame at lg+ so only pane
    // content scrolls; everything else keeps normal page flow.
    <div className={cn("flex min-h-screen flex-col", floor && "lg:h-screen")}>
      <NotificationHost />
      {demoMode && !kiosk && (
        <div className="bg-amber-500 px-4 py-1.5 text-center text-xs font-medium text-amber-950">
          {t("Shared playground, not your hotel. Data is wiped every night.")}
          {" "}
          <a
            href="https://kamrapms.com"
            className="underline underline-offset-2 hover:text-black"
          >
            {t("Get your own Kamra →")}
          </a>
        </div>
      )}
      {!kiosk && !demoMode && <UpdateNag />}
      {!kiosk && !demoMode && <SetupNag />}
      <div className="flex min-h-0 flex-1">
      {!kiosk && (
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-e border-zinc-200 bg-white px-2 py-5 sm:sticky sm:top-0 sm:flex sm:h-screen",
          railCollapsed ? "w-14" : "w-14 lg:w-44",
        )}
      >
        <ModuleRail
          apps={apps}
          current={currentApp}
          collapsed={railCollapsed}
          onToggle={toggleRail}
          brand={navBrand(!railCollapsed)}
        />
      </aside>
      )}
      {!kiosk && (
      <aside className="hidden w-56 shrink-0 flex-col border-e border-zinc-200 bg-white px-3 py-5 sm:sticky sm:top-0 sm:flex sm:h-screen sm:overflow-y-auto sm:overscroll-contain">
        {navAppLabel}
        <nav className="space-y-0.5">{navGroups}</nav>
        {navFooter}
      </aside>
      )}

      {/* Phone: the rail and the module's sub-menu side by side, in a left drawer. */}
      {!kiosk && navOpen && (
        <div className="fixed inset-0 z-50 sm:hidden" role="dialog" aria-modal="true" aria-label={t("Navigation")}>
          <div
            className="absolute inset-0 bg-black/40 animate-fade-in"
            onClick={() => setNavOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 start-0 flex w-80 max-w-[90vw] border-e border-zinc-200 bg-white shadow-2xl animate-fade-in">
            <div className="w-[4.5rem] shrink-0 border-e border-zinc-100 px-1.5 py-5">
              <ModuleRail apps={apps} current={currentApp} collapsed drawer brand={navBrand(false)} />
            </div>
            <aside className="flex min-w-0 flex-1 flex-col px-3 py-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">{navAppLabel}</div>
                <button
                  type="button"
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100"
                  aria-label={t("Close")}
                  onClick={() => setNavOpen(false)}
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>
              <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">{navGroups}</nav>
              {navFooter}
            </aside>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!kiosk && (
        <header className="sticky top-0 z-40 flex min-w-0 items-center gap-2 border-b border-zinc-200 bg-white/90 px-4 py-2.5 backdrop-blur">
          <button
            type="button"
            className="grid size-8 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 sm:hidden"
            aria-label={t("Open menu")}
            title={t("Open menu")}
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
          >
            <Menu className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
          {properties.length > 1 ? (
            <select
              className="min-w-0 max-w-[40vw] truncate rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm font-medium focus:outline-2 focus:outline-brand-600 lg:max-w-xs"
              value={property}
              onChange={(e) => switchProperty(e.target.value)}
              aria-label={t("Property")}
            >
              {properties.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.property_name}
                  {p.city ? ` · ${p.city}` : ""}
                </option>
              ))}
            </select>
          ) : (
            <span className="min-w-0 truncate text-sm font-medium text-zinc-600">
              {properties[0]?.property_name ?? ""}
            </span>
          )}
          <div className="flex min-w-0 flex-1 justify-center px-2">
            <div className="hidden w-full max-w-md lg:block">
              <SearchShortcut />
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("kamra:open-palette"))}
              aria-label={t("Open search")}
              title={t("Open search")}
              className="ms-auto grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 lg:hidden"
            >
              <Search className="size-4" aria-hidden />
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <NotificationBell property={property} />
            {user ? <AccountMenu user={user} onSignOut={signOut} /> : null}
            {canBook && (
              <Button onClick={() => setBooking({})} aria-label={t("New booking")}>
                <Plus className="size-4" aria-hidden />
                <span className="hidden sm:inline">{t("New booking")}</span>
              </Button>
            )}
          </div>
        </header>
        )}

        <main
          key={property}
          className={
            floor
              ? cn(
                  "max-w-none",
                  kiosk
                    ? "h-[100dvh] overflow-hidden p-0"
                    : "min-h-[calc(100dvh-3.5rem)] overflow-auto p-3 lg:min-h-0 lg:flex-1 lg:overflow-hidden",
                )
              : "w-full max-w-none px-4 py-6 lg:px-6"
          }
        >
          {!floor && !kiosk && breadcrumb}
          <ErrorBoundary>
          <Outlet
            context={
              {
                refreshKey,
                canBook,
                modules,
                openBooking: (initial) => {
                  if (canBook) setBooking(initial)
                },
              } satisfies ShellContext
            }
          />
          </ErrorBoundary>
        </main>
      </div>

      {/* Never float over the till / kitchen pass in focus mode. */}
      {!kiosk && (
        <Suspense fallback={null}>
          <HelpPanel />
          <CommandPalette />
        </Suspense>
      )}

      {booking && canBook && (
        <Suspense fallback={null}>
          <BookingDialog
            initial={booking}
            onClose={() => setBooking(null)}
            onBooked={() => setRefreshKey((k) => k + 1)}
          />
        </Suspense>
      )}

      <span className="hidden">
        <IndianRupee className="size-3" aria-hidden />
      </span>
    </div>
    </div>
  )
}
