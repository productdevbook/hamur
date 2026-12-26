// No shadcn item: Base UI's Meter, with Base UI's ID as slug (BN-331, question 10). Its parts and
// classes are base-vega `progress`'s (styles/progress.ts), its nearest neighbour: the same label,
// value, track and indicator, so a meter and a progress bar side by side look alike.

export const meterClassName = 'flex flex-wrap gap-3'

export const meterTrackClassName =
  'relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full bg-muted forced-colors:outline-1'

export const meterIndicatorClassName = 'h-full bg-primary transition-all forced-colors:bg-[Highlight]'

export const meterLabelClassName = 'text-sm font-medium'

export const meterValueClassName = 'ml-auto text-sm text-muted-foreground tabular-nums'
