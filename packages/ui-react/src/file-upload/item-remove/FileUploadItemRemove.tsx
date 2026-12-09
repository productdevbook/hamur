'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { useFileUploadItem, useFileUploadItemPart } from '../item/FileUploadItemContext'

/**
 * Removes the item's file, or dismisses its rejection. Named "Remove report.pdf" unless it has
 * text of its own; focus moves to the next remove button after a press.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadItemRemove = function FileUploadItemRemove(
  props: FileUploadItemRemove.Props,
) {
  const item = useFileUploadItem()
  return useFileUploadItemPart(
    'itemRemove',
    { ...(props as object), text: getChildrenText(props.children) },
    'button',
    item,
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadItemRemove.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface FileUploadItemRemoveState {
  /**
   * Whether the file upload is disabled.
   */
  disabled: boolean
  /**
   * Whether the file upload is read-only.
   */
  readOnly: boolean
}

export interface FileUploadItemRemoveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', FileUploadItemRemoveState> {}

export namespace FileUploadItemRemove {
  export type State = FileUploadItemRemoveState
  export type Props = FileUploadItemRemoveProps
}
