// No shadcn item: hamur's Search Field, with its component ID as slug
// (docs/design/log/search-field.md, decision 41). The Input is `input`'s box with room for the icon
// and the clear button at both ends; the Clear is `button`'s `icon-xs`, 24 by 24 CSS pixels (WCAG
// 2.5.8), shown by `data-visible`. `type="text"` is the default, so no WebKit reset.

export const searchFieldClassName = 'relative flex w-full items-center'

export const searchFieldInputClassName =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 ps-9 pe-9'

export const searchFieldIconClassName =
  'pointer-events-none absolute inset-y-0 start-3 flex items-center text-muted-foreground'

export const searchFieldIconSvgClassName = 'size-4'

export const searchFieldClearClassName =
  'absolute inset-y-0 end-2 my-auto hidden text-muted-foreground hover:text-foreground data-visible:inline-flex'
