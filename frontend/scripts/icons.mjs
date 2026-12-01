// Pranele app icons: a bold white "P" on a brand-blue (#2563eb) square.
// The "P" is drawn as a path (not text) so every rasteriser renders the same
// glyph without needing a font. Run `npm run icons` after changing it; it
// rewrites the SVG mark and every PNG the favicon code and manifest use.
import { writeFileSync, copyFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const BLUE = "#2563eb"
// a 512-unit "P", centred on (256, 256): stem 144-212, bowl to x 368
const P = "M144 120H272A96 96 0 0 1 272 312H212V392H144Z M212 176H266A40 40 0 0 1 266 256H212Z"

// rounded square for tabs and home screens
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${BLUE}"/>
  <path d="${P}" fill="#fff" fill-rule="evenodd"/>
</svg>
`
// maskable: full-bleed square, the "P" shrunk into the 80% safe zone
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BLUE}"/>
  <path d="${P}" fill="#fff" fill-rule="evenodd" transform="translate(256 256) scale(0.7) translate(-256 -256)"/>
</svg>
`

const pub = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url))
writeFileSync(pub("pranele-mark.svg"), mark)
// Desk, login and website pages use the copy Frappe serves at /assets/kamra/
copyFileSync(pub("pranele-mark.svg"), fileURLToPath(new URL("../../kamra/public/pranele-mark.svg", import.meta.url)))

const png = (svg, size, file) =>
  sharp(Buffer.from(svg), { density: 72 * (size / 512) * 4 }).resize(size, size).png().toFile(pub(file))

await Promise.all([
  png(mark, 32, "pranele-32.png"),
  png(mark, 180, "pranele-180.png"),
  png(mark, 192, "pranele-192.png"),
  png(mark, 512, "pranele-512.png"),
  png(maskable, 512, "pranele-maskable-512.png"),
])
console.log("icons: wrote pranele-mark.svg and 5 PNGs")
