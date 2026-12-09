'use client'
import * as React from 'react'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { FileUploadDropzoneContext } from '../dropzone/FileUploadDropzone'

/**
 * Opens the file picker. Inside a Dropzone it is the one control, and the Dropzone stays a drop
 * and paste target.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadTrigger = function FileUploadTrigger(props: FileUploadTrigger.Props) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  const zone = React.useContext(FileUploadDropzoneContext)
  const key = React.useId()
  return usePart(instance, 'trigger', { ...(props as object), partKey: key, zone }, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface FileUploadTriggerState extends FieldRootState {
  /**
   * Whether the user should be unable to change the files.
   */
  readOnly: boolean
}

export interface FileUploadTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', FileUploadTriggerState> {}

export namespace FileUploadTrigger {
  export type State = FileUploadTriggerState
  export type Props = FileUploadTriggerProps
}
