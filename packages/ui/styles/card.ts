// shadcn base-vega `card` (packages/ui/test/fixtures/shadcn/card.json, fetched 2026-11-05). `size="sm"` is
// styled through `data-size` on the root. shadcn's `cn-font-heading` placeholder on the title is
// left out, as in Dialog: no heading font ships with the tokens.

export const cardClassName =
  'group/card flex flex-col gap-(--card-spacing) overflow-hidden rounded-xl bg-card py-(--card-spacing) text-sm text-card-foreground shadow-xs ring-1 ring-foreground/10 [--card-spacing:--spacing(6)] has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(4)] *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl'

export const cardHeaderClassName =
  'group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-t-xl px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)'

export const cardTitleClassName =
  'text-base leading-normal font-medium group-data-[size=sm]/card:text-sm'

export const cardDescriptionClassName = 'text-sm text-muted-foreground'

export const cardActionClassName = 'col-start-2 row-span-2 row-start-1 self-start justify-self-end'

export const cardContentClassName = 'flex flex-col gap-3 px-(--card-spacing)'

export const cardFooterClassName =
  'flex items-center rounded-b-xl px-(--card-spacing) [.border-t]:pt-(--card-spacing)'
