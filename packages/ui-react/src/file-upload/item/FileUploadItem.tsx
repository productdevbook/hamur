'use client'
import * as React from 'react'
import type { FileUploadError } from '@hamur/ui-core'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import { FileUploadListContext } from '../list/FileUploadList'
import { FileUploadItemContext } from './FileUploadItemContext'

/**
 * One file of a list.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadItem = function FileUploadItem(props: FileUploadItem.Props) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  const rejected = React.useContext(FileUploadListContext)
  const key = React.useId()
  const { file } = props
  const item = React.useMemo(() => ({ key, file, rejected }), [key, file, rejected])
  return (
    <FileUploadItemContext.Provider value={item}>
      {usePart(instance, 'item', { ...(props as object), partKey: key, rejected }, 'li')}
    </FileUploadItemContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
>

export interface FileUploadItemState {
  /**
   * The file.
   */
  file: File
  /**
   * The file's name.
   */
  name: string
  /**
   * The file's size in bytes.
   */
  size: number
  /**
   * The file's MIME type.
   */
  type: string
  /**
   * The file's relative path inside a folder, or an empty string.
   */
  path: string
  /**
   * The file's position in its list.
   */
  index: number
  /**
   * Whether the item is in the list of rejections.
   */
  rejected: boolean
  /**
   * The errors of a rejected file.
   */
  errors: readonly FileUploadError[]
  /**
   * The status the application set, such as `uploading`, `error` or `done`.
   */
  status: string | undefined
  /**
   * Whether the file upload is disabled.
   */
  disabled: boolean
  /**
   * Whether the file upload is read-only.
   */
  readOnly: boolean
}

export interface FileUploadItemProps extends BaseUIComponentProps<'li', FileUploadItemState> {
  /**
   * The file the item shows.
   */
  file: File
  /**
   * Any status the application sets, such as `uploading`, `error` or `done`, as `data-status`.
   */
  status?: string | undefined
}

export namespace FileUploadItem {
  export type State = FileUploadItemState
  export type Props = FileUploadItemProps
}
