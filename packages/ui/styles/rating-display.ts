// No shadcn item: hamur's RatingDisplay, with its component ID as slug (BN-331, question 10),
// the read-only stars of an average. Its stars are `rating`'s (styles/rating.ts) at icon size: the
// muted outline and a `primary` copy clipped to `--rating-item-fill`.

export const ratingDisplayClassName = 'inline-flex items-center gap-0.5'

export const ratingDisplayItemClassName =
  'group/rating-display-item relative inline-flex size-4 shrink-0 text-muted-foreground [&_svg]:pointer-events-none'

export const ratingDisplayItemIconClassName = 'size-full'

/** The filled star over the outline, cut at `--rating-item-fill` (from the right in RTL). */
export const ratingDisplayItemFillClassName =
  'absolute inset-0 size-full fill-current text-primary [clip-path:inset(0_calc(100%_-_var(--rating-item-fill))_0_0)] group-data-[fill=empty]/rating-display-item:hidden rtl:[clip-path:inset(0_0_0_calc(100%_-_var(--rating-item-fill)))]'
