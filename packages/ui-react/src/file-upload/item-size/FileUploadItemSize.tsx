'use client'
import type * as React from 'react'
import { fileUploadPrimitive, getFileUploadItemSize } from '@hamur/ui-dom/file-upload'
import type { FileUploadOptions } from '@hamur/ui-dom/file-upload'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import { useFileUploadItem, useFileUploadItemPart } from '../item/FileUploadItemContext'

const selectLocale = (_: unknown, options: FileUploadOptions) => options.formatLocale

/**
 * The file's size, in decimal units formatted with `locale` ("1.23 MB").
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadItemSize = function FileUploadItemSize(props: FileUploadItemSize.Props) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  const item = useFileUploadItem()
  const locale = useSelect(instance, selectLocale)
  const { size } = item.file
  const formatted = getFileUploadItemSize({ formatLocale: locale } as FileUploadOptions, item.file)
  const { children } = props
  return useFileUploadItemPart(
    'itemSize',
    {
      ...(props as object),
      children:
        typeof children === 'function' ? children(formatted, size) : (children ?? formatted),
    },
    'span',
    item,
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadItemSize.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface FileUploadItemSizeState {}

export interface FileUploadItemSizeProps extends Omit<
  BaseUIComponentProps<'span', FileUploadItemSizeState>,
  'children'
> {
  /**
   * The text, or a function of the formatted size and the size in bytes.
   */
  children?:
    | React.ReactNode
    | ((formattedSize: string, bytes: number) => React.ReactNode)
    | undefined
}

export namespace FileUploadItemSize {
  export type State = FileUploadItemSizeState
  export type Props = FileUploadItemSizeProps
}
