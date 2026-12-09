import {
  createComponent,
  createEffect,
  createRenderEffect,
  createSignal,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ImageCropperAspectRatio,
  ImageCropperChangeEventDetails,
  ImageCropperChangeReason,
  ImageCropperCrop,
  ImageCropperFlip,
  ImageCropperLabels,
  ImageCropperShape,
  ImageCropperWheelZoom,
  FieldRootState,
} from '@hamur/ui-core'
import { optionKeys } from '@hamur/ui-core/primitive/index'
import {
  ImageCropperFieldLink,
  getImageCropperValueKey,
  imageCropperPrimitive,
  imageCropperTags,
} from '@hamur/ui-dom/image-cropper'
import type {
  ImageCropperActions,
  ImageCropperCommitEventDetails,
  ImageCropperFieldInput,
  ImageCropperGenericChangeEventDetails,
} from '@hamur/ui-dom/image-cropper'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'
import { SlotPart } from '../internals/slotPart'
import { withLiveProps, withProps } from '../internals/withProps'

/** The Field the link reads from handlers and effects: its getters follow signals, which a read outside a scope warns about. */
const untracked = <T extends object>(object: T): T =>
  new Proxy(object, { get: (target, key) => untrack(() => Reflect.get(target, key)) })

const OPTIONS = optionKeys(imageCropperPrimitive)

/**
 * `run` once the Root is created, before its parts are bound (the first crop is the one the
 * options give, not the one an image that is already loaded makes), then after each change of
 * `deps` once the parts that mounted in the same pass are bound, as React's commit runs after its
 * children's.
 */
function createCommit(deps: () => unknown, run: () => void) {
  const [pass, setPass] = createSignal(0, { ownedWrite: true })
  let first = true
  createEffect(deps, () => {
    if (first) {
      first = false
      untrack(run)
    } else {
      setPass((count) => count + 1)
    }
  })
  createEffect(pass, () => untrack(run), { defer: true })
}

/** The Root is its Field's control; its hidden input follows it. */
const imageCropperField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const id = useBaseUiId(() => options.id)
  const value = useSelect(instance, getImageCropperValueKey)
  const link = new ImageCropperFieldLink(instance)
  const input = {
    field: untracked(field),
    form,
    labelable: untracked(labelable),
    scope: undefined,
    get id() {
      return id()
    },
  } as unknown as ImageCropperFieldInput
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        labelable.messageIds.join(' '),
      ] as const,
    write,
    { defer: true },
  )
  createCommit(
    () =>
      [
        id(),
        value(),
        field.name,
        field.disabled,
        labelable.labelId,
        ...OPTIONS.map((name) => options[name]),
      ] as const,
    () => {
      link.sync(input)
    },
  )
  const setInput = (element: HTMLInputElement | null) => {
    field.validation.inputRef.current = element
    applyRefs(
      untrack(() => options.inputRef),
      element,
    )
  }
  onCleanup(() => setInput(null))
  return {
    props: withProps(props, {}, 'inputRef'),
    after: () =>
      createComponent(SlotPart, {
        instance,
        slot: 'hiddenInput',
        tag: imageCropperTags.hiddenInput,
        ref: setInput,
      }),
  }
}

export const imageCropperParts = createParts(
  imageCropperPrimitive,
  imageCropperTags,
  imageCropperField,
)

/**
 * Groups the parts of the image cropper and holds the crop, the zoom, the rotation and the flip.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperRoot(props: ImageCropperRootProps): JSX.Element {
  const locale = useFormatLocale(() => props.locale)
  return createComponent(
    imageCropperParts.Root,
    withLiveProps(props, {
      formatLocale: { get: () => locale(), enumerable: true },
    }) as never,
  )
}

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

export interface ImageCropperRootProps
  extends
    PartProps<ImageCropperRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value'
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
    | ((value: ImageCropperCrop | null, eventDetails: ImageCropperRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an interaction ends: a pointer release, the release of the keys
   * that changed the crop, or 300 ms after the last wheel or pinch event.
   */
  onValueCommitted?:
    | ((value: ImageCropperCrop | null, eventDetails: ImageCropperRootCommitEventDetails) => void)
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
    | ((zoom: number, eventDetails: ImageCropperRootZoomChangeEventDetails) => void)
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
    | ((rotation: number, eventDetails: ImageCropperRootRotationChangeEventDetails) => void)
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
    | ((flip: ImageCropperFlip, eventDetails: ImageCropperRootFlipChangeEventDetails) => void)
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
  actionsRef?: { current: ImageCropperRootActions | null } | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  id?: string | undefined
  /**
   * The parts of the image cropper.
   */
  children?: JSX.Element
}

export type ImageCropperRootChangeEventReason = ImageCropperChangeReason
export type ImageCropperRootChangeEventDetails = ImageCropperChangeEventDetails
export type ImageCropperRootCommitEventDetails = ImageCropperCommitEventDetails
export type ImageCropperRootZoomChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootRotationChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootFlipChangeEventDetails = ImageCropperGenericChangeEventDetails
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
