// shadcn base-vega `popover` (packages/ui/test/fixtures/shadcn/popover.json, fetched 2026-11-05). The popup
// keys on Base UI's `data-open`, `data-closed` and `data-side`.

export const popoverContentPositionerClassName = 'isolate z-50'

export const popoverContentClassName =
  'z-50 flex w-72 origin-(--transform-origin) flex-col gap-4 rounded-md bg-popover p-4 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const popoverScrollClassName =
  'max-h-(--available-height) max-w-(--available-width) overflow-y-auto overscroll-contain'

export const popoverHeaderClassName = 'flex flex-col gap-1 text-sm'

export const popoverTitleClassName = 'font-medium'

export const popoverDescriptionClassName = 'text-muted-foreground'
