# Toast

A short message that stacks at the edge of the screen and leaves on its own, by swipe or from its close button.

## Usage

Render `Toaster` once near the root of the app, then call `toast.add({ title, description })` from anywhere. `type` (`success`, `info`, `warning`, `error`, `loading`) picks the icon, and `actionProps` adds an action button. Stacking, timeouts, swipe to dismiss and the live region come from the headless [Toast](/docs/toast).

For anchored feedback in a custom viewport, wrap `<Toast toast={item}>…</Toast>` in `<ToastPositioner toast={item} anchor={button}>` and put `<ToastArrow />` inside the positioner.

## Examples

| Example | Shows                       |
| ------- | --------------------------- |
| Default | A button that adds a toast. |

## Notes

Differences from shadcn's: this item stands in for shadcn's `sonner` (the sonner library), and its props follow Base UI's Toast. `toast("Saved")` is `toast.add({ title: "Saved" })`; `toast.success(…)` and the other type helpers are `toast.add({ type: "success", … })`; `toast.promise` is the manager's `promise`, and `toast.dismiss(id)` is `toast.close(id)`. `Toaster` takes the Toast provider's props (`limit`, `timeout`, `toastManager`) in place of sonner's `position`, `richColors`, `theme` and `expand`. There is no `next-themes` dependency.
