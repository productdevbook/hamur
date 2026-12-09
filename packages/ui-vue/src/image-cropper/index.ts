import { createTextVNode, h } from 'vue'
import type {
  FieldRootState,
  ImageCropperAreaState as CoreAreaState,
  ImageCropperChangeEventDetails,
  ImageCropperChangeReason,
  ImageCropperGridState as CoreGridState,
  ImageCropperHandleState as CoreHandleState,
  ImageCropperImageState as CoreImageState,
  ImageCropperLabels,
  ImageCropperRootState as CoreRootState,
  ImageCropperViewportState as CoreViewportState,
} from '@hamur/ui-core'
import {
  ImageCropperFieldLink,
  getImageCropperInstructionsText,
  getImageCropperValueKey,
  imageCropperPrimitive,
  imageCropperTags,
} from '@hamur/ui-dom/image-cropper'
import type {
  ImageCropperActions,
  ImageCropperCommitEventDetails,
  ImageCropperGenericChangeEventDetails,
} from '@hamur/ui-dom/image-cropper'
import { createParts, modelChange, useOption, withoutModels } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'
import { formControl, groupControl, useHiddenInput } from '../primitive-form'
import type { InputRef } from '../primitive-form'
import { useBaseUiId, useFieldContext } from '../internals'
import { useFormatLocale } from '../server'

export type ImageCropperRootState = FieldRootState & CoreRootState
export type ImageCropperViewportState = CoreViewportState
export type ImageCropperImageState = CoreImageState
export type ImageCropperAreaState = CoreAreaState
export type ImageCropperHandleState = CoreHandleState
export type ImageCropperGridState = CoreGridState
export type ImageCropperStatusState = Record<string, never>

export type ImageCropperRootLabels = ImageCropperLabels
export type ImageCropperRootActions = ImageCropperActions
export type ImageCropperRootChangeEventReason = ImageCropperChangeReason
export type ImageCropperRootChangeEventDetails = ImageCropperChangeEventDetails
export type ImageCropperRootCommitEventDetails = ImageCropperCommitEventDetails
export type ImageCropperRootZoomChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootRotationChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootFlipChangeEventDetails = ImageCropperGenericChangeEventDetails

export const ImageCropperRootDataAttributes = {
  /** Present when the image cropper is disabled. */
  disabled: 'data-disabled',
  /** Present when the image cropper is read-only. */
  readonly: 'data-readonly',
  /** Present when the image and the viewport are both measured. */
  ready: 'data-ready',
  /** Present while the crop area or a handle is being dragged. */
  dragging: 'data-dragging',
  /** Present while the image is being panned or pinched. */
  panning: 'data-panning',
  /** Present when the crop area is fixed and the image moves under it. */
  fixed: 'data-fixed',
  /** The shape of the crop: `rectangle` or `circle`. */
  shape: 'data-shape',
  /** Present while the image is loading. */
  loading: 'data-loading',
  /** Present when the image failed to load. */
  error: 'data-error',
  /** Present when the crop is valid (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the crop is invalid (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the crop has changed from its first value (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when focus has left the image cropper (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the image cropper has a crop (when wrapped in Field.Root). */
  filled: 'data-filled',
  /** Present when the crop area or a handle is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const

export const ImageCropperViewportDataAttributes = {
  /** Present when the image and the viewport are both measured. */
  ready: 'data-ready',
  /** Present while the crop area or a handle is being dragged. */
  dragging: 'data-dragging',
  /** Present while the image is being panned or pinched. */
  panning: 'data-panning',
  /** Present when the zoom is above 1. */
  zoomed: 'data-zoomed',
} as const

export const ImageCropperImageDataAttributes = {
  /** Present while the image is loading. */
  loading: 'data-loading',
  /** Present when the image failed to load. */
  error: 'data-error',
  /** Present when the flip is `'horizontal'` or `'both'`. */
  flipHorizontal: 'data-flip-horizontal',
  /** Present when the flip is `'vertical'` or `'both'`. */
  flipVertical: 'data-flip-vertical',
} as const

export const ImageCropperAreaDataAttributes = {
  /** Present while the crop area or a handle is being dragged. */
  dragging: 'data-dragging',
  /** Present while a handle is being dragged. */
  resizing: 'data-resizing',
  /** Present when the image cropper is disabled. */
  disabled: 'data-disabled',
  /** Present when the image cropper is read-only. */
  readonly: 'data-readonly',
  /** The shape of the crop: `rectangle` or `circle`. */
  shape: 'data-shape',
  /** Present when the crop area is fixed and the image moves under it. */
  fixed: 'data-fixed',
  /** Present when the crop area has keyboard focus. */
  focusVisible: 'data-focus-visible',
} as const

export const ImageCropperHandleDataAttributes = {
  /** The edge or corner the handle resizes from. */
  position: 'data-position',
  /** Present while the handle is being dragged. */
  dragging: 'data-dragging',
  /** Present when the image cropper is disabled. */
  disabled: 'data-disabled',
  /** Present on an edge handle. */
  edge: 'data-edge',
  /** Present on a corner handle. */
  corner: 'data-corner',
} as const

export const ImageCropperGridDataAttributes = {
  /** The number of rows. */
  rows: 'data-rows',
  /** The number of columns. */
  columns: 'data-columns',
  /** Present while the crop area or a handle is being dragged. */
  dragging: 'data-dragging',
  /** Present while a handle is being dragged. */
  resizing: 'data-resizing',
} as const

const MODELS = ['value', 'zoom', 'rotation', 'flip'] as const

const group = groupControl(ImageCropperFieldLink, {
  scoped: false,
  controlId: (props) => useBaseUiId(() => props.id as string | undefined),
})

/**
 * The Root is its Field's control (`ImageCropperFieldLink`) with the hidden input after it. The
 * crop, the zoom, the rotation and the flip are not controlled keys: `v-model:value`, `:zoom`,
 * `:rotation` and `:flip` follow their changes through `modelChange`. The author's
 * `aria-labelledby` is a slot prop, which a Field label replaces.
 */
const imageCropperRoot: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: formControl.props.inputRef },
  late: true,
  before(props, attrs) {
    const formatLocale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    const onValueChange = modelChange(props, attrs, 'value')
    const onZoomChange = modelChange(props, attrs, 'zoom')
    const onRotationChange = modelChange(props, attrs, 'rotation')
    const onFlipChange = modelChange(props, attrs, 'flip')
    return () => ({
      onValueChange,
      onZoomChange,
      onRotationChange,
      onFlipChange,
      formatLocale: formatLocale.value,
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = group.setup(instance, props, attrs, expose, sync)
    const { validation } = useFieldContext()
    const crop = useOption(instance, getImageCropperValueKey)
    const hidden = useHiddenInput(
      instance,
      validation,
      () => props.inputRef as InputRef,
      'hiddenInput',
    )
    let root: Element | undefined
    // The Root renders a Fragment with the hidden input, so `$el` is the group.
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      attrs(rest) {
        void crop.value
        const { 'aria-labelledby': _, ...others } = control.attrs(withoutModels(rest, MODELS))
        return others
      },
      props: (slotProps) => ({ ...slotProps, ariaLabelledby: attrs['aria-labelledby'] }),
      element: (element) => void (root = element),
      after: () => [hidden({}, {})],
    }
  },
}

/** The Image takes `crossOrigin` before its `src`, which a browser would otherwise fetch without CORS. */
const imageLife: PartLife<{ crossOrigin?: string | undefined }> = (_instance, props, attrs) => ({
  get attrs() {
    const { crossorigin, ...rest } = attrs
    return { crossorigin: props.crossOrigin ?? crossorigin, ...rest }
  },
})
imageLife.props = { crossOrigin: { type: String, default: undefined } }

/** The Area holds its visually hidden instructions as its last child. */
const areaLife: PartLife = (instance) => {
  const text = useOption(instance, getImageCropperInstructionsText)
  return {
    children: (slot) => (slotProps) => [
      ...(slot?.(slotProps) ?? []),
      h(parts.Instructions, null, () => [createTextVNode(text.value)]),
    ],
  }
}

type ImageCropperParts = Parts<
  typeof imageCropperPrimitive,
  typeof imageCropperTags,
  { inputRef?: InputRef | undefined },
  { image: PartLife<{ crossOrigin?: string | undefined }> }
>

const parts: ImageCropperParts = createParts(
  imageCropperPrimitive,
  imageCropperTags,
  imageCropperRoot,
  {
    image: imageLife,
    area: areaLife,
  },
)

/**
 * Groups the parts of the image cropper and holds the crop, the zoom, the rotation and the flip.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 */
export const ImageCropperRoot: ImageCropperParts['Root'] = parts.Root

/**
 * The box the image is fitted in. Clips the image and holds the crop area.
 * Renders a `<div>` element.
 */
export const ImageCropperViewport: ImageCropperParts['Viewport'] = parts.Viewport

/**
 * The image to crop, placed by the zoom, the pan, the rotation and the flip.
 * Renders an `<img>` element.
 */
export const ImageCropperImage: ImageCropperParts['Image'] = parts.Image

/**
 * The crop, a slider that moves with the arrow keys and holds the grid and the handles.
 * Rendered once the image and the viewport are measured.
 * Renders a `<div>` element.
 */
export const ImageCropperArea: ImageCropperParts['Area'] = parts.Area

/**
 * A handle that resizes the crop from an edge or a corner. Not rendered when the crop area is
 * fixed.
 * Renders a `<div>` element.
 */
export const ImageCropperHandle: ImageCropperParts['Handle'] = parts.Handle

/**
 * Guide lines over the crop area, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export const ImageCropperGrid: ImageCropperParts['Grid'] = parts.Grid

/**
 * A visually hidden live region that announces the crop after a change settles, and the image's
 * loading and error.
 * Renders a `<div>` element.
 */
export const ImageCropperStatus: ImageCropperParts['Status'] = parts.Status

export const ImageCropper: Pick<
  ImageCropperParts,
  'Root' | 'Viewport' | 'Image' | 'Area' | 'Handle' | 'Grid' | 'Status'
> = {
  Root: ImageCropperRoot,
  Viewport: ImageCropperViewport,
  Image: ImageCropperImage,
  Area: ImageCropperArea,
  Handle: ImageCropperHandle,
  Grid: ImageCropperGrid,
  Status: ImageCropperStatus,
}
