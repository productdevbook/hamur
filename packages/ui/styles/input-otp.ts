// shadcn base-vega `input-otp` (packages/ui/test/fixtures/shadcn/input-otp.json, fetched 2026-11-06), built
// on Base UI's OTP Field instead of the input-otp library. That library renders one hidden input
// and a `<div>` per slot that it marks `data-active`; OTP Field renders a real `<input>` per slot,
// so the slot's `data-[active=true]:` utilities are written `focus-visible:` (the focused input
// is the active slot) and the slot adds `bg-transparent text-center` for its input, with the
// hidden input's `disabled:cursor-not-allowed`. The container's `cn-input-otp` placeholder is left
// out (a CLI-resolved style hook, as `cn-menu-target`). The fake caret is not drawn: each slot is
// an input with the browser's own caret.

/** The Base UI root (input-otp's container). */
export const inputOtpClassName = 'flex items-center has-disabled:opacity-50'

export const inputOtpGroupClassName =
  'flex items-center rounded-md has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40'

export const inputOtpSlotClassName =
  'relative flex size-9 items-center justify-center border-y border-r border-input bg-transparent text-center text-sm shadow-xs transition-all outline-none first:rounded-l-md first:border-l last:rounded-r-md focus-visible:z-10 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed aria-invalid:border-destructive focus-visible:aria-invalid:border-destructive focus-visible:aria-invalid:ring-destructive/20 dark:bg-input/30 dark:focus-visible:aria-invalid:ring-destructive/40'

export const inputOtpSeparatorClassName = "flex items-center [&_svg:not([class*='size-'])]:size-4"
