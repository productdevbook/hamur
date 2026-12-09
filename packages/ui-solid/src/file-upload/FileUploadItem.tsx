import { createComponent, createMemo, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FileUploadError } from '@hamur/ui-core'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { FileUploadPartItem } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { itemContext, useFileUploadListContext } from './context'

/**
 * One file of a list.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadItem(props: FileUploadItemProps): JSX.Element {
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  const list = useFileUploadListContext()
  const key = createUniqueId()
  const item = createMemo<FileUploadPartItem>(
    () => ({ key, file: props.file, rejected: list.rejected }),
    { equals: (a, b) => a.file === b.file && a.rejected === b.rejected },
  )
  return createComponent(itemContext.Context, {
    value: {
      get item() {
        return item()
      },
    },
    get children() {
      return usePart(
        instance,
        'item',
        merge(props, {
          key,
          get rejected() {
            return list.rejected
          },
        }) as UsePartProps,
        'li',
      )
    },
  })
}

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

export interface FileUploadItemProps
  extends
    PartProps<FileUploadItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {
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
