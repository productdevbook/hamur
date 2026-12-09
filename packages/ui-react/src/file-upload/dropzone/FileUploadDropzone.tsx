'use client'
import * as React from 'react'
import type { FileUploadDragVerdict } from '@hamur/ui-core'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { FieldRootState } from '../../field/root/FieldRoot'

/** The key of the Dropzone a Trigger is placed in. */
export const FileUploadDropzoneContext = React.createContext<string | undefined>(undefined)

/**
 * The area files are dropped on. A button that opens the picker, named by its content and the
 * Field label, unless it contains a Trigger or `openOnPress` is `false`: it is then a drop and
 * paste target only.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadDropzone = function FileUploadDropzone(props: FileUploadDropzone.Props) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  const key = React.useId()
  return (
    <FileUploadDropzoneContext.Provider value={key}>
      {usePart(instance, 'dropzone', { ...(props as object), partKey: key }, 'div')}
    </FileUploadDropzoneContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadDropzone.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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
  extends NonNativeButtonProps, BaseUIComponentProps<'div', FileUploadDropzoneState> {
  /**
   * Whether a press opens the picker, which makes the Dropzone a button. Ignored while the
   * Dropzone contains a Trigger.
   * @default true
   */
  openOnPress?: boolean | undefined
}

export namespace FileUploadDropzone {
  export type State = FileUploadDropzoneState
  export type Props = FileUploadDropzoneProps
}
