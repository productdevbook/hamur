// No shadcn item: hamur's ColorSwatch, with its component ID as slug (BN-331, question 10;
// docs/design/log/color-picker.md, decision 17). A 24px rounded square drawing `--color` over a
// checkerboard, so a transparent color shows what it is.

export const colorSwatchClassName =
  'inline-block size-6 shrink-0 rounded-md border border-foreground/20 [background:linear-gradient(var(--color),var(--color)),conic-gradient(color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_25%,var(--background)_0_50%,color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_0_75%,var(--background)_0)_0_0/8px_8px] data-empty:border-dashed'
