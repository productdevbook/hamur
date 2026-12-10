// No shadcn item: hamur's Clipboard, with its component ID as slug
// (docs/design/log/clipboard.md, decision 57). The Label sits on its own row over the Input and the
// Trigger; the Input is `input`'s box, read-only and truncated; the Trigger is `button`'s outline
// `icon`, 36 by 36 CSS pixels (WCAG 2.5.8). The Indicator shows lucide's Copy, Check while copied
// and X while failed, hidden from assistive technology: the status region, the Root's last child,
// says the result.

export const clipboardClassName = 'flex w-full flex-wrap items-center gap-2'

export const clipboardLabelClassName =
  'basis-full text-sm leading-none font-medium select-none data-disabled:opacity-50'

/** `input`'s box, filling the row beside the Trigger and cutting a long value with an ellipsis. */
export const clipboardInputClassName =
  'h-9 w-full min-w-0 flex-1 truncate rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50 md:text-sm dark:bg-input/30'

export const clipboardValueClassName = 'min-w-0 truncate text-sm data-disabled:opacity-50'

/** Beside `button`'s classes; dimmed while disabled and still focusable. */
export const clipboardTriggerClassName =
  'shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

export const clipboardIndicatorClassName =
  'group/clipboard-indicator inline-flex shrink-0 items-center justify-center'

/** The Indicator's lucide Copy, shown while idle or copying. */
export const clipboardIndicatorCopyClassName =
  'group-data-copied/clipboard-indicator:hidden group-data-failed/clipboard-indicator:hidden'

/** The Indicator's lucide Check, shown while copied. */
export const clipboardIndicatorCopiedClassName =
  'hidden group-data-copied/clipboard-indicator:block'

/** The Indicator's lucide X, shown while failed. */
export const clipboardIndicatorFailedClassName =
  'hidden text-destructive group-data-failed/clipboard-indicator:block'
