import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { dropzoneContext } from './context'

/**
 * Opens the file picker. Inside a Dropzone it is the one control, and the Dropzone stays a drop
 * and paste target.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadTrigger(props: FileUploadTriggerProps): JSX.Element {
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  const zone = dropzoneContext.useOptional()
  return usePart(
    instance,
    'trigger',
    merge(props, {
      key: createUniqueId(),
      get zone() {
        return zone?.key
      },
    }) as UsePartProps,
    'button',
  )
}

export interface FileUploadTriggerState extends FieldRootState {
  /**
   * Whether the user should be unable to change the files.
   */
  readOnly: boolean
}

export interface FileUploadTriggerProps
  extends
    PartProps<FileUploadTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  id?: string | undefined
}

export namespace FileUploadTrigger {
  export type State = FileUploadTriggerState
  export type Props = FileUploadTriggerProps
}
