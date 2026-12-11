// No shadcn item: hamur's ColorPicker, with its component ID as slug (BN-331, question 10;
// docs/design/log/color-picker.md, decision 17). The surfaces draw the gradients the Root hands them
// (`--area-background`, `--channel-gradient`, `--wheel-gradient`) and the alpha slider and the
// swatches a checkerboard under them. Every thumb is a white ring with a dark outline inside and
// out, readable on any color (WCAG 1.4.11), 20px, with the radio's focus ring under
// `data-focused`. The popup is `popover`'s (packages/ui/test/fixtures/shadcn/popover.json); the Trigger,
// Close and EyeDropper take `button`'s `buttonVariants` (in the framework files).

export const colorPickerClassName = 'flex w-fit flex-col gap-3'

/** The color in the Trigger, before its text. */
export const colorPickerTriggerSwatchClassName =
  'inline-block size-5 shrink-0 rounded-sm border border-foreground/20 [background:linear-gradient(var(--color),var(--color)),conic-gradient(color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_25%,var(--background)_0_50%,color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_0_75%,var(--background)_0)_0_0/8px_8px]'

export const colorPickerPositionerClassName = 'isolate z-50'

export const colorPickerPopupClassName =
  'z-50 flex w-72 origin-(--transform-origin) flex-col gap-4 rounded-md bg-popover p-4 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const colorPickerCloseClassName = 'self-end'

export const colorPickerAreaClassName =
  'relative h-40 w-full cursor-crosshair rounded-md [background:var(--area-background)] data-disabled:cursor-not-allowed data-disabled:opacity-50 data-readonly:cursor-default'

export const colorPickerAreaThumbClassName =
  'z-10 box-border size-5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6),inset_0_0_0_1px_rgb(0_0_0/0.6)] outline-none data-focused:ring-3 data-focused:ring-ring/50'

export const colorPickerChannelSliderClassName =
  'relative h-4 w-full cursor-pointer rounded-full [background:var(--channel-gradient),conic-gradient(color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_25%,var(--background)_0_50%,color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_0_75%,var(--background)_0)_0_0/8px_8px] data-[orientation=vertical]:h-40 data-[orientation=vertical]:w-4 data-disabled:cursor-not-allowed data-disabled:opacity-50'

export const colorPickerChannelSliderThumbClassName =
  'z-10 box-border size-5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6),inset_0_0_0_1px_rgb(0_0_0/0.6)] outline-none data-focused:ring-3 data-focused:ring-ring/50'

/**
 * The ring is drawn by `::before`, 0.5rem past the Wheel's box on every side: the thumb sits on the
 * circle that touches the box, so its middle is the middle of the ring.
 */
export const colorPickerWheelClassName =
  'relative m-2 size-40 cursor-pointer self-center before:absolute before:-inset-2 before:rounded-full before:[background:var(--wheel-gradient)] before:[mask:radial-gradient(farthest-side,transparent_calc(100%_-_1rem),#000_calc(100%_-_1rem))] data-disabled:cursor-not-allowed data-disabled:opacity-50'

export const colorPickerWheelThumbClassName =
  'z-10 box-border size-5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6),inset_0_0_0_1px_rgb(0_0_0/0.6)] outline-none data-focused:ring-3 data-focused:ring-ring/50'

export const colorPickerInputClassName =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 font-mono text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

export const colorPickerChannelInputClassName =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 font-mono text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 w-16 text-center tabular-nums'

export const colorPickerSwatchClassName =
  'inline-block size-6 shrink-0 rounded-md border border-foreground/20 [background:linear-gradient(var(--color),var(--color)),conic-gradient(color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_25%,var(--background)_0_50%,color-mix(in_oklch,var(--muted-foreground)_25%,var(--background))_0_75%,var(--background)_0)_0_0/8px_8px] data-empty:border-dashed'

export const colorPickerValueClassName = 'font-mono text-sm text-muted-foreground tabular-nums'

export const colorPickerEyeDropperClassName =
  'aria-disabled:pointer-events-none aria-disabled:opacity-50'
