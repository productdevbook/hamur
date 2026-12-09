'use client'
import * as React from 'react'
import type {
  ImageCropperAspectRatio,
  ImageCropperChangeReason,
  ImageCropperCrop,
  ImageCropperDetails,
  ImageCropperFlip,
  ImageCropperLabels,
  ImageCropperShape,
  ImageCropperWheelZoom,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  ImageCropperFieldLink,
  getImageCropperValueKey,
  imageCropperPrimitive,
  imageCropperTags,
} from '@hamur/ui-dom/image-cropper'
import type { ImageCropperActions } from '@hamur/ui-dom/image-cropper'
import type { ImageCropperFieldInput } from '@hamur/ui-dom/image-cropper'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import { createParts, holdWrites, memo, usePart, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new ImageCropperFieldLink(instance))

/** The hidden input the form submits, which the Field validates. */
function HiddenInput(props: { instance: AnyInstance; inputRef: unknown }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'hiddenInput',
    {
      ref: [props.inputRef, validation.inputRef],
      suppressHydrationWarning: true,
    },
    'input',
  )
}

/** The Root's Field side, and the hidden input after the Root. */
const imageCropperField: RootCapability = (instance, options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const id = useBaseUiId(options.id as string | undefined)
  const value = useSelect(instance, getImageCropperValueKey)
  const link = linkOf(instance)
  const input = {
    id,
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as ImageCropperFieldInput
  holdWrites(instance, () => link.write(input))
  const { inputRef, ...rest } = props
  return {
    props: rest,
    after: <HiddenInput instance={instance} inputRef={inputRef} />,
    commit: () => link.sync(input),
    // The props are new on each render: the controller takes them after every commit of the Root.
    deps: [props, value, field, form, labelable, id],
  }
}

export const imageCropperParts = createParts(
  imageCropperPrimitive,
  imageCropperTags,
  imageCropperField,
)
const Root = imageCropperParts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups the parts of the image cropper and holds the crop, the zoom, the rotation and the flip.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export const ImageCropperRoot = function ImageCropperRoot(props: ImageCropperRoot.Props) {
  return <Root {...(props as object)} formatLocale={useFormatLocale(props.locale)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ImageCropperRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ImageCropperRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the crop.
   */
  readOnly: boolean
  /**
   * Whether the image and the viewport are both measured.
   */
  ready: boolean
  /**
   * Whether the crop area or a handle is being dragged.
   */
  dragging: boolean
  /**
   * Whether the image is being panned or pinched.
   */
  panning: boolean
  /**
   * Whether the crop area is fixed and the image moves under it.
   */
  fixed: boolean
  /**
   * The shape of the crop.
   */
  shape: ImageCropperShape
  /**
   * Whether the image is loading.
   */
  loading: boolean
  /**
   * Whether the image failed to load.
   */
  error: boolean
}

export interface ImageCropperRootProps extends Omit<
  BaseUIComponentProps<'div', ImageCropperRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The crop, `{ x, y, width, height }` in integer pixels of the oriented, flipped and rotated
   * image, or `null` while there is no image. Use when controlled.
   */
  value?: ImageCropperCrop | null | undefined
  /**
   * The crop when the component is initially rendered, clamped once the image is measured.
   * Without one, the component picks a centred crop. Use when uncontrolled.
   * @default null
   */
  defaultValue?: ImageCropperCrop | null | undefined
  /**
   * Event handler called when the crop changes. `eventDetails.crop` holds the exact crop before
   * rounding.
   */
  onValueChange?:
    | ((value: ImageCropperCrop | null, eventDetails: ImageCropperRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an interaction ends: a pointer release, the release of the keys
   * that changed the crop, or 300 ms after the last wheel or pinch event.
   */
  onValueCommitted?:
    | ((value: ImageCropperCrop | null, eventDetails: ImageCropperRoot.CommitEventDetails) => void)
    | undefined
  /**
   * The zoom, 1 being the image fitted in the viewport. Use when controlled.
   */
  zoom?: number | undefined
  /**
   * The zoom when the component is initially rendered. Use when uncontrolled.
   * @default 1
   */
  defaultZoom?: number | undefined
  /**
   * Event handler called when the zoom changes.
   */
  onZoomChange?:
    | ((zoom: number, eventDetails: ImageCropperRoot.ZoomChangeEventDetails) => void)
    | undefined
  /**
   * The smallest zoom.
   * @default 1
   */
  minZoom?: number | undefined
  /**
   * The largest zoom.
   * @default 5
   */
  maxZoom?: number | undefined
  /**
   * The zoom a key adds or removes; the wheel and a pinch scale by it.
   * @default 0.1
   */
  zoomStep?: number | undefined
  /**
   * The rotation in degrees, clockwise. Use when controlled.
   */
  rotation?: number | undefined
  /**
   * The rotation when the component is initially rendered. Use when uncontrolled.
   * @default 0
   */
  defaultRotation?: number | undefined
  /**
   * Event handler called when the rotation changes.
   */
  onRotationChange?:
    | ((rotation: number, eventDetails: ImageCropperRoot.RotationChangeEventDetails) => void)
    | undefined
  /**
   * The flip, applied before the rotation. Use when controlled.
   */
  flip?: ImageCropperFlip | undefined
  /**
   * The flip when the component is initially rendered. Use when uncontrolled.
   * @default 'none'
   */
  defaultFlip?: ImageCropperFlip | undefined
  /**
   * Event handler called when the flip changes.
   */
  onFlipChange?:
    | ((flip: ImageCropperFlip, eventDetails: ImageCropperRoot.FlipChangeEventDetails) => void)
    | undefined
  /**
   * The width / height ratio of the crop: a number locks it, `{ min, max }` limits it. Free when
   * not given.
   */
  aspectRatio?: ImageCropperAspectRatio | undefined
  /**
   * The shape of the crop. A circle forces the ratio to 1; the value stays a rectangle.
   * @default 'rectangle'
   */
  shape?: ImageCropperShape | undefined
  /**
   * Whether the crop area is fixed in the centre and the image moves under it.
   * @default false
   */
  fixedArea?: boolean | undefined
  /**
   * The smallest crop width in image pixels.
   * @default 1
   */
  minWidth?: number | undefined
  /**
   * The smallest crop height in image pixels.
   * @default 1
   */
  minHeight?: number | undefined
  /**
   * The largest crop width in image pixels.
   * @default Infinity
   */
  maxWidth?: number | undefined
  /**
   * The largest crop height in image pixels.
   * @default Infinity
   */
  maxHeight?: number | undefined
  /**
   * Whether the crop must stay inside the rotated image.
   * @default true
   */
  restrictToImage?: boolean | undefined
  /**
   * The share of each side of the image the automatic crop covers, from 0 to 1.
   * @default 0.8
   */
  initialCoverage?: number | undefined
  /**
   * The distance an arrow key moves the crop, in image pixels.
   * @default 1
   */
  step?: number | undefined
  /**
   * The distance Shift with an arrow key, Page Up and Page Down move the crop, in image pixels.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * When the wheel zooms: with Ctrl or Cmd held, always, or never.
   * @default 'ctrl'
   */
  wheelZoom?: ImageCropperWheelZoom | undefined
  /**
   * Whether two pointers on the viewport zoom the image.
   * @default true
   */
  pinchZoom?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the crop. In free mode the zoom and the pan still
   * work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted. The value is the JSON of
   * `{ x, y, width, height, rotation, flip, zoom }`.
   */
  name?: string | undefined
  /**
   * The texts, in English by default: the names, the instructions, the value texts and the
   * status messages.
   */
  labels?: Partial<ImageCropperLabels> | undefined
  /**
   * The locale of the numbers in the value text and the status messages.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * A ref to imperative actions: `setValue`, `reset`, `toBlob`, `toCanvas` and `getDetails`.
   */
  actionsRef?: React.RefObject<ImageCropperRoot.Actions | null> | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type ImageCropperRootChangeEventReason = ImageCropperChangeReason
export type ImageCropperRootChangeEventDetails = BaseUIChangeEventDetails<
  ImageCropperRoot.ChangeEventReason,
  ImageCropperDetails
>
export type ImageCropperRootCommitEventDetails = BaseUIGenericEventDetails<
  ImageCropperRoot.ChangeEventReason,
  ImageCropperDetails
>
export type ImageCropperRootZoomChangeEventDetails = BaseUIChangeEventDetails<
  ImageCropperRoot.ChangeEventReason,
  { corrected: boolean }
>
export type ImageCropperRootRotationChangeEventDetails = ImageCropperRootZoomChangeEventDetails
export type ImageCropperRootFlipChangeEventDetails = ImageCropperRootZoomChangeEventDetails
export type ImageCropperRootActions = ImageCropperActions

export namespace ImageCropperRoot {
  export type State = ImageCropperRootState
  export type Props = ImageCropperRootProps
  export type Labels = ImageCropperLabels
  export type Actions = ImageCropperRootActions
  export type ChangeEventReason = ImageCropperRootChangeEventReason
  export type ChangeEventDetails = ImageCropperRootChangeEventDetails
  export type CommitEventDetails = ImageCropperRootCommitEventDetails
  export type ZoomChangeEventDetails = ImageCropperRootZoomChangeEventDetails
  export type RotationChangeEventDetails = ImageCropperRootRotationChangeEventDetails
  export type FlipChangeEventDetails = ImageCropperRootFlipChangeEventDetails
}
