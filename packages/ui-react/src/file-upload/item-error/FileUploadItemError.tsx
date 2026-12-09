'use client'
import type * as React from 'react'
import { getFileUploadErrorText } from '@hamur/ui-core'
import type { FileUploadError } from '@hamur/ui-core'
import { fileUploadPrimitive, getFileUploadPartItemState } from '@hamur/ui-dom/file-upload'
import type { FileUploadOptions, FileUploadView } from '@hamur/ui-dom/file-upload'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import { useFileUploadItem, useFileUploadItemPart } from '../item/FileUploadItemContext'

/**
 * Why a rejected file was not added: its messages, which also describe the item's remove button.
 * Renders nothing for a file without errors.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadItemError = function FileUploadItemError(props: FileUploadItemError.Props) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  const item = useFileUploadItem()
  const errors = useSelect(
    instance,
    (state: FileUploadView, options: FileUploadOptions) =>
      getFileUploadPartItemState(state, options, item).errors,
  )
  const { children } = props
  return useFileUploadItemPart(
    'itemError',
    {
      ...(props as object),
      children:
        typeof children === 'function'
          ? children(errors)
          : (children ?? getFileUploadErrorText(errors)),
    },
    'span',
    item,
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadItemError.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface FileUploadItemErrorState {}

export interface FileUploadItemErrorProps extends Omit<
  BaseUIComponentProps<'span', FileUploadItemErrorState>,
  'children'
> {
  /**
   * The text, or a function of the file's errors. By default, their messages joined.
   */
  children?: React.ReactNode | ((errors: readonly FileUploadError[]) => React.ReactNode) | undefined
}

export namespace FileUploadItemError {
  export type State = FileUploadItemErrorState
  export type Props = FileUploadItemErrorProps
}
