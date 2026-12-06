// Notices a new deploy before it breaks anything.
//
// Every release renames the built files (index-<hash>.js and each screen's
// chunk) and deletes the old ones. A tab opened before the deploy still points
// at the old names, so the next screen it opens fails to load and the desk
// sees "A new version is ready". Instead we look, now and then, at the
// index.html the server has now; when its entry script differs from the one
// this tab is running, the next in-app navigation becomes a full page load
// and picks up the new build quietly.

const ENTRY = /assets\/index-[\w-]+\.js/
const EVERY_MS = 5 * 60_000

const TRIED_KEY = "kamra_build_reload_for"

let stale = false
let lastCheck = 0

function runningEntry(): string | null {
  for (const s of document.querySelectorAll<HTMLScriptElement>("script[type=module][src]")) {
    const m = s.src.match(ENTRY)
    if (m) return m[0]
  }
  return null
}

/** True once the server has a different build from the one this tab runs. */
export function isStaleBuild(): boolean {
  return stale
}

/** Compare the running build with the server's, at most every few minutes.
 *  Never throws: a failed check just means "no news". */
export async function checkForNewBuild(force = false): Promise<boolean> {
  if (!import.meta.env.PROD || stale || !navigator.onLine) return stale
  if (!force && Date.now() - lastCheck < EVERY_MS) return stale
  lastCheck = Date.now()
  const mine = runningEntry()
  if (!mine) return stale
  try {
    // a static file served by the web server: no Python, the query busts caches
    const res = await fetch(`${import.meta.env.BASE_URL}index.html?v=${Date.now()}`, {
      cache: "no-store",
      credentials: "omit",
    })
    if (!res.ok) return stale
    const theirs = (await res.text()).match(ENTRY)?.[0]
    if (!theirs || theirs === mine) return stale
    // We already reloaded once to reach this build and still came back on
    // the old one (a server mid-deploy, a cache in between): don't loop.
    if (sessionStorage.getItem(TRIED_KEY) === theirs) return stale
    sessionStorage.setItem(TRIED_KEY, theirs)
    stale = true
  } catch {
    // offline or mid-deploy: try again later
  }
  return stale
}
