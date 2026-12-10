'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { fileUploadParts } from '../root/FileUploadRoot'

const Clear = fileUploadParts.Clear as unknown as React.FC<Record<string, unknown>>

/**
 * Removes every file and the rejections. Focus stays on it after a press.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadClear = function FileUploadClear(props: FileUploadClear.Props) {
  return <Clear {...(props as object)} text={getChildrenText(props.children)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface FileUploadClearState {
  /**
   * Whether there are no files and no rejections to clear, or the file upload is disabled or
   * read-only.
   */
  disabled: boolean
}

export interface FileUploadClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', FileUploadClearState> {
  /**
   * Whether the button stays focusable while there is nothing to clear, so focus stays on it
   * after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace FileUploadClear {
  export type State = FileUploadClearState
  export type Props = FileUploadClearProps
}
