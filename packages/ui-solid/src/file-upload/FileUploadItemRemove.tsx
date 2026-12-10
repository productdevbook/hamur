import type { JSX } from '@solidjs/web'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { itemContext, useFileUploadItemPart } from './context'

/**
 * Removes the item's file, or dismisses its rejection. Named "Remove report.pdf" unless it has
 * text of its own; focus moves to the next remove button after a press.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadItemRemove(props: FileUploadItemRemoveProps): JSX.Element {
  itemContext.use()
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  return useFileUploadItemPart(
    'itemRemove',
    withChildrenText(props as UsePartProps, instance, 'itemRemove') as UsePartProps,
    'button',
  )
}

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
  extends
    PartProps<FileUploadItemRemoveState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace FileUploadItemRemove {
  export type State = FileUploadItemRemoveState
  export type Props = FileUploadItemRemoveProps
}
