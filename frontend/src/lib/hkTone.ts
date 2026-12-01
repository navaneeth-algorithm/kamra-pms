/*  One colour per housekeeping status, for every view that shows one (room
    board, housekeeping board, Today, tape chart, the phone app, the room
    panel, check-in and room change). Dirty is red so it is the first thing
    you see; Clean is green; Inspected keeps the light-blue brand style;
    Ready is teal; Out of order is a quiet grey (the lock icon and the label
    say why), so it is never mistaken for Dirty. The text label is always
    shown too: colour is never the only cue. The shades used are the ones
    index.css remaps for dark mode. */

import type { HkStatus } from "./rooms"

/** Chip and tile style: border, background and text. */
export const HK_TONE: Record<HkStatus, string> = {
  Clean: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Inspected: "border-brand-200 bg-brand-50 text-brand-900",
  Ready: "border-teal-400 bg-teal-50 text-teal-900",
  Dirty: "border-rose-200 bg-rose-50 text-rose-700",
  "Out of Order": "border-zinc-300 bg-zinc-100 text-zinc-700",
}

/** Room tiles on the boards: as HK_TONE, with a strong red edge on a dirty
 *  room so it stands out from the solid blue occupied tiles, and a firmer
 *  grey edge on a room out of order or out of service. */
export const HK_TILE: Record<HkStatus, string> = {
  ...HK_TONE,
  Dirty: "border-rose-500 bg-rose-50 text-rose-700",
  "Out of Order": "border-zinc-400 bg-zinc-100 text-zinc-700",
}

/** Hover shade for the status buttons that use HK_TONE. */
export const HK_HOVER: Record<HkStatus, string> = {
  Clean: "hover:bg-emerald-100",
  Inspected: "hover:bg-brand-100",
  Ready: "hover:bg-teal-100",
  Dirty: "hover:bg-rose-100",
  "Out of Order": "hover:bg-zinc-200",
}

/** Legend and count dots. */
export const HK_DOT: Record<HkStatus, string> = {
  Clean: "bg-emerald-600",
  Inspected: "bg-brand-600",
  Ready: "bg-teal-500",
  Dirty: "bg-rose-500",
  "Out of Order": "bg-zinc-500",
}

/** Plain text colour (the tape chart's room column, counts). */
export const HK_TEXT: Record<HkStatus, string> = {
  Clean: "text-emerald-700",
  Inspected: "text-brand-700",
  Ready: "text-teal-700",
  Dirty: "text-rose-700",
  "Out of Order": "text-zinc-500",
}

/** The Badge tone for each status (list screens, legends). */
export const HK_BADGE: Record<HkStatus, "green" | "sky" | "rose" | "zinc"> = {
  Clean: "green",
  Inspected: "sky",
  Ready: "green",
  Dirty: "rose",
  "Out of Order": "zinc",
}
