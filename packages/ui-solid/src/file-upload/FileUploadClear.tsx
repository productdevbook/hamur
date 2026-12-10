import type { JSX } from '@solidjs/web'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import type { UsePartProps } from '../internals/primitive'

/**
 * Removes every file and the rejections. Focus stays on it after a press.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadClear(props: FileUploadClearProps): JSX.Element {
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  return usePart(
    instance,
    'clear',
    withChildrenText(props as UsePartProps, instance, 'clear') as UsePartProps,
    'button',
  )
}

export interface FileUploadClearState {
  /**
   * Whether there are no files and no rejections to clear, or the file upload is disabled or
   * read-only.
   */
  disabled: boolean
}

export interface FileUploadClearProps
  extends
    PartProps<FileUploadClearState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the button stays focusable while there is nothing to clear, so focus stays on it
   * after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace FileUploadClear {
  export type State = FileUploadClearState
  export type Props = FileUploadClearProps
}
