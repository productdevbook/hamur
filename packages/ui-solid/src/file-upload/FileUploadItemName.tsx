import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { UsePartProps } from '../internals/primitive'
import { useFileUploadItemPart } from './context'

/**
 * The file's name.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadItemName(props: FileUploadItemNameProps): JSX.Element {
  return useFileUploadItemPart('itemName', props as UsePartProps, 'span', (context) => ({
    get children() {
      return props.children ?? context.item.file.name
    },
  }))
}

export interface FileUploadItemNameState {}

export interface FileUploadItemNameProps
  extends
    PartProps<FileUploadItemNameState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace FileUploadItemName {
  export type State = FileUploadItemNameState
  export type Props = FileUploadItemNameProps
}
