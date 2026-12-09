import { createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getFileUploadErrorText, getFileUploadItemState } from '@hamur/ui-core'
import type { FileUploadError } from '@hamur/ui-core'
import { fileUploadModel, fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { FileUploadOptions, FileUploadView } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { itemContext, useFileUploadItemPart } from './context'

const selectModel = (state: FileUploadView, options: FileUploadOptions) =>
  fileUploadModel(state, options)

/**
 * Why a rejected file was not added: its messages, which also describe the item's remove button.
 * Renders nothing for a file without errors.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadItemError(props: FileUploadItemErrorProps): JSX.Element {
  itemContext.use()
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  const model = useSelect(instance, selectModel as (state: any, options?: any) => any)
  return useFileUploadItemPart('itemError', props as UsePartProps, 'span', (context) => {
    const errors = createMemo(
      () => getFileUploadItemState(model(), context.item.file, context.item.rejected).errors,
    )
    return {
      get children() {
        const child = props.children
        // A function without parameters is an accessor of JSX, not a function of the errors.
        if (typeof child === 'function' && child.length > 0) {
          return (child as (errors: readonly FileUploadError[]) => JSX.Element)(errors())
        }
        return child === undefined ? getFileUploadErrorText(errors()) : child
      },
    }
  })
}

export interface FileUploadItemErrorState {}

export interface FileUploadItemErrorProps
  extends
    Omit<PartProps<FileUploadItemErrorState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The text, or a function of the file's errors. By default, their messages joined.
   */
  children?: JSX.Element | ((errors: readonly FileUploadError[]) => JSX.Element) | undefined
  id?: string | undefined
}

export namespace FileUploadItemError {
  export type State = FileUploadItemErrorState
  export type Props = FileUploadItemErrorProps
}
