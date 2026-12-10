import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { qrCodeParts } from './QrCodeRoot'
import type { QrCodeRootState } from './QrCodeRoot'

/**
 * The image of the code, named "QR code: " and the value unless given a name. Holds the Pattern;
 * CSS sizes it, and its `background-color` is the light colour.
 * Renders an `<svg>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export function QrCodeFrame(props: QrCodeFrameProps): JSX.Element {
  return createComponent(qrCodeParts.Frame, props as never)
}

export interface QrCodeFrameState extends QrCodeRootState {}

export interface QrCodeFrameProps
  extends
    PartProps<QrCodeFrameState>,
    Omit<
      JSX.SvgSVGAttributes<SVGSVGElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

export namespace QrCodeFrame {
  export type State = QrCodeFrameState
  export type Props = QrCodeFrameProps
}

/**
 * The dark modules, filled with `currentColor`. Place it inside the Frame.
 * Renders a `<path>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export function QrCodePattern(props: QrCodePatternProps): JSX.Element {
  return createComponent(qrCodeParts.Pattern, props as never)
}

export interface QrCodePatternState extends QrCodeRootState {}

export interface QrCodePatternProps
  extends
    PartProps<QrCodePatternState>,
    Omit<JSX.PathSVGAttributes<SVGPathElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace QrCodePattern {
  export type State = QrCodePatternState
  export type Props = QrCodePatternProps
}

/**
 * A logo or other content over the code, hidden from assistive technology. The modules under it
 * stay drawn, so use level `Q` or `H` with it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export function QrCodeOverlay(props: QrCodeOverlayProps): JSX.Element {
  return createComponent(qrCodeParts.Overlay, props as never)
}

export interface QrCodeOverlayState extends QrCodeRootState {}

export interface QrCodeOverlayProps
  extends
    PartProps<QrCodeOverlayState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace QrCodeOverlay {
  export type State = QrCodeOverlayState
  export type Props = QrCodeOverlayProps
}
