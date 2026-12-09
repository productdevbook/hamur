'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useFileUploadItem, useFileUploadItemPart } from '../item/FileUploadItemContext'

/**
 * The file's name.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadItemName = function FileUploadItemName(props: FileUploadItemName.Props) {
  const item = useFileUploadItem()
  return useFileUploadItemPart(
    'itemName',
    { ...(props as object), children: props.children ?? item.file.name },
    'span',
    item,
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadItemName.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface FileUploadItemNameState {}

export interface FileUploadItemNameProps extends BaseUIComponentProps<
  'span',
  FileUploadItemNameState
> {}

export namespace FileUploadItemName {
  export type State = FileUploadItemNameState
  export type Props = FileUploadItemNameProps
}
