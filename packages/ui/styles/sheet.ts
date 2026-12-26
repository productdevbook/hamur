// shadcn base-vega `sheet` (packages/ui/test/fixtures/shadcn/sheet.json, fetched 2026-11-05), a Base UI
// Dialog. It animates with Base UI's `data-starting-style` and `data-ending-style`; `data-side`
// is the content's own attribute. The title's `cn-font-heading` placeholder is left out.

export const sheetOverlayClassName =
  'fixed inset-0 z-50 bg-black/10 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs'

export const sheetContentClassName =
  'fixed z-50 flex max-h-dvh flex-col gap-4 overflow-y-auto overscroll-contain bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition duration-200 ease-in-out data-ending-style:opacity-0 data-starting-style:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=bottom]:data-ending-style:translate-y-[2.5rem] data-[side=bottom]:data-starting-style:translate-y-[2.5rem] data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-ending-style:translate-x-[-2.5rem] data-[side=left]:data-starting-style:translate-x-[-2.5rem] data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-ending-style:translate-x-[2.5rem] data-[side=right]:data-starting-style:translate-x-[2.5rem] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-ending-style:translate-y-[-2.5rem] data-[side=top]:data-starting-style:translate-y-[-2.5rem] data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm'

/** The corner close button of `SheetContent` (a ghost `icon-sm` Button). */
export const sheetContentCloseClassName = 'absolute top-4 right-4'

/** The visually hidden label of the corner close button. */
export const sheetCloseLabelClassName = 'sr-only'

export const sheetHeaderClassName = 'flex flex-col gap-1.5 p-4'

export const sheetFooterClassName = 'mt-auto flex flex-col gap-2 p-4'

export const sheetTitleClassName = 'font-medium text-foreground'

export const sheetDescriptionClassName = 'text-sm text-muted-foreground'
