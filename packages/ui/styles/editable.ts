// No shadcn item: hamur's Editable, with its component ID as slug
// (docs/design/log/editable.md, decision 50). The Preview has the Input's box with a transparent
// border, so starting an edit moves nothing; it shows a border and a fill on hover and a ring on
// focus (WCAG 1.4.11, 2.4.7), and keeps a 24 by 24 CSS pixel target while empty (WCAG 2.5.8). The
// triggers are `button`'s `icon-xs`, 24 by 24 CSS pixels.

export const editableClassName =
  'group/editable flex w-full min-w-0 items-center gap-1 text-sm has-[textarea]:items-start data-disabled:opacity-50'

/** The value as a button: line breaks kept, the placeholder dimmed, an affordance on hover. */
export const editablePreviewClassName =
  'flex min-h-9 min-w-6 flex-1 items-center rounded-md border border-transparent px-2.5 py-1.5 text-base whitespace-pre-wrap wrap-break-word outline-none transition-[color,background-color,border-color,box-shadow] md:text-sm data-empty:text-muted-foreground [&[role=button]:not([aria-disabled=true])]:cursor-text [&[role=button]:not([aria-disabled=true])]:hover:border-input [&[role=button]:not([aria-disabled=true])]:hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 data-disabled:cursor-not-allowed dark:data-invalid:border-destructive/50 dark:data-invalid:ring-destructive/40'

/** `input`'s box; destructive while a commit is refused; a `textarea` grows from two lines. */
export const editableInputClassName =
  'min-h-9 w-full min-w-0 flex-1 rounded-md border border-input bg-transparent px-2.5 py-1.5 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&:is(textarea)]:min-h-16 data-autoresize:max-w-full data-autoresize:[&:is(textarea)]:resize-none data-autoresize:[&:not(textarea)]:w-auto data-autoresize:[&:not(textarea)]:min-w-16 data-autoresize:[&:not(textarea)]:flex-none'

/** `button`'s ghost `icon-xs` beside the text, dimmed while disabled. */
export const editableTriggerClassName =
  'shrink-0 text-muted-foreground hover:text-foreground disabled:cursor-not-allowed aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent group-has-[textarea]/editable:mt-1.5'
