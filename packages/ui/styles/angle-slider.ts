// No shadcn item: hamur's Angle Slider, with its component ID as slug
// (docs/design/log/angle-slider.md, decision 56). The Control is a dial whose rim is Slider's
// `bg-muted` track filled in the primary colour from 0 to the value through the Root's
// `--angle-slider-angle`; the Markers are ticks on the inner side of the rim, the Indicator a needle
// between the ticks and the Value, which sits in the middle of the dial, and the Thumb Slider's
// on the rim. Under forced colours, where backgrounds are not drawn, the rim, ticks and needle are
// outlined.

export const angleSliderClassName = 'flex w-fit flex-col items-center gap-2'

export const angleSliderLabelClassName = 'text-sm font-medium'

/**
 * The rim is drawn by `::before`, 3px past the Control's box on every side and 6px wide, so the
 * Thumb, placed on the circle that touches the box, sits on its middle.
 */
export const angleSliderControlClassName =
  'relative size-28 shrink-0 cursor-pointer rounded-full select-none before:absolute before:-inset-0.75 before:rounded-full before:[background:conic-gradient(var(--primary)_var(--angle-slider-angle),var(--muted)_0)] before:[mask:radial-gradient(farthest-side,transparent_calc(100%_-_0.375rem),#000_calc(100%_-_0.375rem))] data-disabled:cursor-not-allowed data-disabled:opacity-50 forced-colors:before:border forced-colors:before:border-solid'

/** The Marker's box is centred on the rim; the tick is turned to its angle and moved inwards. */
export const angleSliderMarkerClassName =
  'h-1.5 w-0.5 rounded-full bg-muted-foreground/40 [rotate:var(--angle-slider-marker-angle)] [transform:translateY(0.875rem)] data-filled:bg-primary forced-colors:border forced-colors:border-solid'

export const angleSliderValueClassName =
  'pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 text-sm tabular-nums'

/** A layer turned to the value: the needle is drawn at its top, inside the ticks. */
export const angleSliderIndicatorClassName =
  'before:absolute before:top-5 before:left-1/2 before:h-2.5 before:w-0.5 before:-translate-x-1/2 before:rounded-full before:bg-primary forced-colors:before:border forced-colors:before:border-solid'

export const angleSliderThumbClassName =
  'z-10 block size-4 shrink-0 rounded-full border border-primary bg-white shadow-sm ring-ring/50 transition-[color,box-shadow] select-none hover:ring-4 has-focus-visible:ring-4 has-focus-visible:outline-hidden data-disabled:pointer-events-none'
