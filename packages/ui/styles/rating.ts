// No shadcn item: hamur's Rating, with its component ID as slug (BN-331, question 10;
// docs/design/log/rating.md, decision 20). Each star is lucide's Star drawn twice: the outline in
// the muted colour, and a filled copy in `primary` clipped to `--rating-item-fill` from the
// inline-start edge, so half and other partial stars show. The stars are 24px targets (WCAG 2.2,
// 2.5.8) with the radio's focus ring; Clear is a ghost icon button of the same size.

export const ratingClassName =
  'flex w-fit items-center gap-0.5 aria-[orientation=vertical]:flex-col'

export const ratingItemClassName =
  'group/rating-item relative inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none transition-[color,box-shadow] focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_svg]:pointer-events-none'

/** The outline star, the whole size of the item, so a press position is a position on the star. */
export const ratingItemIconClassName = 'size-full'

/** The filled star over the outline, cut at `--rating-item-fill` (from the right in RTL). */
export const ratingItemFillClassName =
  'absolute inset-0 size-full fill-current text-primary [clip-path:inset(0_calc(100%_-_var(--rating-item-fill))_0_0)] group-data-[fill=empty]/rating-item:hidden rtl:[clip-path:inset(0_0_0_calc(100%_-_var(--rating-item-fill)))]'

export const ratingClearClassName =
  "inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-[color,box-shadow] outline-none select-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 dark:hover:bg-muted/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const ratingValueClassName =
  'ml-1.5 text-sm text-muted-foreground tabular-nums data-previewing:text-foreground'
