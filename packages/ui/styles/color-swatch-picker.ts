// No shadcn item: hamur's ColorSwatchPicker, with its component ID as slug (BN-331,
// question 10; docs/design/log/color-picker.md, decision 17). Each Item is a 24px swatch drawing
// `--color` over a checkerboard; the checked one gets a foreground ring with a gap, the focused one
// the radio's focus ring.

export const colorSwatchPickerClassName = 'flex flex-wrap items-center gap-2'

export const colorSwatchPickerItemClassName =
  'inline-block size-6 shrink-0 cursor-pointer rounded-md border border-foreground/20 outline-none transition-shadow [background:linear-gradient(var(--color),var(--color)),conic-gradient(color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_25%,var(--background)_0_50%,color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_0_75%,var(--background)_0)_0_0/8px_8px] focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--foreground)] data-disabled:cursor-not-allowed data-disabled:opacity-50'
