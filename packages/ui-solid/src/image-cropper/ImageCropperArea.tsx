import { createComponent, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ImageCropperShape } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getImageCropperInstructionsText, imageCropperPrimitive } from '@hamur/ui-dom/image-cropper'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

function Instructions(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, getImageCropperInstructionsText)
  return usePart(
    props.instance,
    'instructions',
    {
      get children() {
        return text()
      },
    },
    'span',
  )
}

/**
 * The crop, a slider that moves with the arrow keys and holds the grid and the handles.
 * Rendered once the image and the viewport are measured.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Image Cropper](https://base-ui.com/react/components/image-cropper)
 */
export function ImageCropperArea(props: ImageCropperAreaProps): JSX.Element {
  const instance = useRootInstance(imageCropperPrimitive, 'ImageCropper')
  const children = (state: unknown) => {
    const own = props.children
    return untrack(() => [
      typeof own === 'function' && own.length ? own(state as never) : own,
      createComponent(Instructions, { instance }),
    ])
  }
  return usePart(
    instance,
    'area',
    merge(props, {
      get children() {
        return children
      },
    }) as UsePartProps,
    'div',
  )
}

export interface ImageCropperAreaState {
  /**
   * Whether the crop area or a handle is being dragged.
   */
  dragging: boolean
  /**
   * Whether a handle is being dragged.
   */
  resizing: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the crop.
   */
  readOnly: boolean
  /**
   * The shape of the crop.
   */
  shape: ImageCropperShape
  /**
   * Whether the crop area is fixed and the image moves under it.
   */
  fixed: boolean
  /**
   * Whether the crop area has keyboard focus.
   */
  focusVisible: boolean
}

export interface ImageCropperAreaProps
  extends
    PartProps<ImageCropperAreaState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ImageCropperArea {
  export type State = ImageCropperAreaState
  export type Props = ImageCropperAreaProps
}
