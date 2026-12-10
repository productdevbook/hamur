// No shadcn item: hamur's Signature Pad, with its component ID as slug
// (docs/design/log/signature-pad.md, decisions 52 and 53). The Control has the Input's box, so its
// border and ring follow the other fields (WCAG 1.4.11, 2.4.7); the ink is `currentColor` on the
// Strokes; Clear, Undo and Redo are `button`'s `icon-xs`, 24 by 24 CSS pixels (WCAG 2.5.8).

/** The Control on its own row, the buttons wrapped under it at the end. */
export const signaturePadClassName = 'flex w-full flex-wrap items-center justify-end gap-1'

/** `input`'s box, 160 px high, clipping the ink to its rounded corners. */
export const signaturePadControlClassName =
  'relative h-40 w-full min-w-0 cursor-crosshair overflow-hidden rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-readonly:cursor-default data-disabled:cursor-not-allowed data-disabled:opacity-50 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

/** The ink: the paths fill `currentColor`. */
export const signaturePadStrokesClassName = 'text-foreground'

/** A dashed muted baseline near the bottom; its content (an "×", "Sign above") sits on it. */
export const signaturePadGuideClassName =
  'pointer-events-none absolute inset-x-6 bottom-8 flex items-end gap-2 border-b border-dashed border-muted-foreground/50 pb-1 text-sm text-muted-foreground select-none'

/** `button`'s ghost `icon-xs` under the Control, dimmed while unavailable. */
export const signaturePadButtonClassName =
  'shrink-0 text-muted-foreground hover:text-foreground disabled:cursor-not-allowed aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:hover:text-muted-foreground'
