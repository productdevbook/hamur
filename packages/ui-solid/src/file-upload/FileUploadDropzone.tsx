import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState, FileUploadDragVerdict } from '@hamur/ui-core'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { dropzoneContext } from './context'

/**
 * The area files are dropped on. A button that opens the picker, named by its content and the
 * Field label, unless it contains a Trigger or `openOnPress` is `false`: it is then a drop and
 * paste target only.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadDropzone(props: FileUploadDropzoneProps): JSX.Element {
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  const key = createUniqueId()
  return createComponent(dropzoneContext.Context, {
    value: { key },
    get children() {
      return usePart(instance, 'dropzone', merge(props, { key }) as UsePartProps, 'div')
    },
  })
}

export interface FileUploadDropzoneState extends FieldRootState {
  /**
   * Whether the user should be unable to change the files.
   */
  readOnly: boolean
  /**
   * Whether files are dragged over the Dropzone.
   */
  dragging: boolean
  /**
   * What a drop would do, as far as the drag tells: `accept`, `reject`, or `null` while unknown
   * or not dragging.
   */
  dragVerdict: FileUploadDragVerdict | null
}

export interface FileUploadDropzoneProps
  extends
    PartProps<FileUploadDropzoneState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * Whether a press opens the picker, which makes the Dropzone a button. Ignored while the
   * Dropzone contains a Trigger.
   * @default true
   */
  openOnPress?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
  id?: string | undefined
}

export namespace FileUploadDropzone {
  export type State = FileUploadDropzoneState
  export type Props = FileUploadDropzoneProps
}
