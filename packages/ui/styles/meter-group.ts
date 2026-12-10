// No shadcn item: hamur's Meter Group, with its component ID as slug
// (docs/design/log/meter-group.md, decision 55). Meter's label, value and track (styles/meter.ts),
// one segment per value along the track, and the Items under it as the legend, each with a dot in
// its segment's colour. Segments and dots take the primary colour, fading by `data-index` (0 to 2,
// then the rest alike); a gap in the background colour parts adjacent segments (WCAG 1.4.11), and
// under forced colours, where backgrounds vanish, segments and dots are outlined instead (row 34).

export const meterGroupClassName = 'flex flex-wrap gap-3'

export const meterGroupLabelClassName = 'text-sm font-medium'

export const meterGroupValueClassName = 'ml-auto text-sm text-muted-foreground tabular-nums'

export const meterGroupTrackClassName =
  'relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full bg-muted'

export const meterGroupIndicatorClassName =
  'h-full shrink-0 bg-primary/25 transition-all not-last:not-data-empty:border-e-2 not-last:not-data-empty:border-background data-[index=0]:bg-primary data-[index=1]:bg-primary/70 data-[index=2]:bg-primary/45 forced-colors:not-data-empty:border forced-colors:not-data-empty:border-solid'

export const meterGroupItemClassName =
  'flex items-center gap-1.5 text-sm before:size-2 before:shrink-0 before:rounded-full before:bg-primary/25 data-[index=0]:before:bg-primary data-[index=1]:before:bg-primary/70 data-[index=2]:before:bg-primary/45 forced-colors:before:border forced-colors:before:border-solid'

export const meterGroupItemLabelClassName = 'text-muted-foreground'

export const meterGroupItemValueClassName = 'tabular-nums'
