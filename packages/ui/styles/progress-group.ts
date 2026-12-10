// No shadcn item: hamur's Progress Group, with its component ID as slug
// (docs/design/log/meter-group.md, decision 55). Meter Group's classes (styles/meter-group.ts), as
// Progress and Meter share theirs: Progress's label, value and track, one segment per value, and
// the Items under it as the legend. While indeterminate the segments have no width, as Progress's
// indicator has none.

export const progressGroupClassName = 'flex flex-wrap gap-3'

export const progressGroupLabelClassName = 'text-sm font-medium'

export const progressGroupValueClassName = 'ml-auto text-sm text-muted-foreground tabular-nums'

export const progressGroupTrackClassName =
  'relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full bg-muted'

export const progressGroupIndicatorClassName =
  'h-full shrink-0 bg-primary/25 transition-all not-last:not-data-empty:border-e-2 not-last:not-data-empty:border-background data-[index=0]:bg-primary data-[index=1]:bg-primary/70 data-[index=2]:bg-primary/45 forced-colors:not-data-empty:border forced-colors:not-data-empty:border-solid'

export const progressGroupItemClassName =
  'flex items-center gap-1.5 text-sm before:size-2 before:shrink-0 before:rounded-full before:bg-primary/25 data-[index=0]:before:bg-primary data-[index=1]:before:bg-primary/70 data-[index=2]:before:bg-primary/45 forced-colors:before:border forced-colors:before:border-solid'

export const progressGroupItemLabelClassName = 'text-muted-foreground'

export const progressGroupItemValueClassName = 'tabular-nums'
