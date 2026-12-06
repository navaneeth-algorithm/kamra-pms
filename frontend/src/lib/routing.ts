// The SPA is served at /pranele in production and at / by the Vite dev server.
// (It used to be /kamra; the server redirects those old links.)
export const ROUTER_BASENAME = import.meta.env.PROD ? "/pranele" : "/"

// Prefix an in-app path with the basename for a full-page navigation
// (window.location), which the router's own navigate() would otherwise add.
export function toFullPath(path: string): string {
  const base = ROUTER_BASENAME === "/" ? "" : ROUTER_BASENAME
  return base + (path.startsWith("/") ? path : "/" + path)
}
