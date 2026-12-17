// No shadcn item: hamur's own Emoji Picker, with its component ID as slug. The Root takes `popover`'s
// surface, the Search `input`'s box at 32px and the Clear `button`'s ghost icon-xs (copied or composed,
// since a style module imports only `cva`). A Row is 32px and a GroupLabel 28px, the sizes the grid's
// scroll arithmetic measures, and `grid-cols-8` is the Root's default `columns`; rings are inset so the
// scrolling areas do not clip them.

export const emojiPickerClassName =
  'flex w-80 max-w-full flex-col gap-2 rounded-md bg-popover p-2 text-popover-foreground shadow-md ring-1 ring-foreground/10 data-disabled:pointer-events-none data-disabled:opacity-50'

export const emojiPickerSearchClassName =
  'h-8 min-w-0 flex-1 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30 [&::-webkit-search-cancel-button]:hidden'

export const emojiPickerSearchClearClassName = 'shrink-0'

export const emojiPickerCategoriesClassName =
  'flex items-center gap-0.5 overflow-x-auto border-b px-0.5 pt-0.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

export const emojiPickerCategoryClassName =
  'inline-flex size-7 shrink-0 items-center justify-center rounded-md border-b-2 border-transparent text-base leading-none outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:border-primary aria-[current=true]:bg-muted disabled:pointer-events-none disabled:opacity-50'

export const emojiPickerViewportClassName = 'h-64 overflow-y-auto overscroll-contain'

export const emojiPickerLoadingClassName =
  'flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground'

export const emojiPickerErrorClassName =
  'flex h-full items-center justify-center p-4 text-center text-sm text-destructive'

export const emojiPickerEmptyClassName =
  'flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground'

export const emojiPickerListClassName = 'relative outline-none'

export const emojiPickerGroupLabelClassName =
  'sticky top-0 z-10 flex h-7 items-center bg-popover px-1 text-xs font-medium text-muted-foreground'

export const emojiPickerRowClassName = 'grid h-8 grid-cols-8'

export const emojiPickerItemClassName =
  'flex size-full cursor-default items-center justify-center rounded-md text-xl leading-none outline-none select-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-highlighted:bg-accent data-selected:bg-accent data-selected:ring-1 data-selected:ring-primary data-selected:ring-inset data-selected:focus-visible:ring-2 data-selected:focus-visible:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 [&_img]:size-5 [&_img]:object-contain'

export const emojiPickerActiveEmojiClassName =
  'flex size-8 items-center justify-center text-2xl leading-none [&_img]:size-6 [&_img]:object-contain'

export const emojiPickerSkinToneClassName = 'flex items-center gap-1'

export const emojiPickerSkinToneItemClassName =
  'size-6 shrink-0 rounded-full border border-foreground/20 outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-popover aria-checked:ring-2 aria-checked:ring-primary aria-checked:ring-offset-1 aria-checked:ring-offset-popover aria-checked:focus-visible:ring-ring data-[tone=dark]:bg-[#4f3326] data-[tone=light]:bg-[#f7d7b5] data-[tone=medium]:bg-[#bb8458] data-[tone=medium-dark]:bg-[#8b5a3c] data-[tone=medium-light]:bg-[#e0b48a] data-[tone=none]:bg-amber-300 disabled:pointer-events-none disabled:opacity-50'
