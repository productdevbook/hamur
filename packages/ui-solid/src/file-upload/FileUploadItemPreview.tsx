import { createEffect } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { FileUploadApi } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { itemContext, useFileUploadItemPart } from './context'

/**
 * A thumbnail of an image file, from an object URL created after mount and revoked when the file
 * changes or the part unmounts. Renders nothing for a file that is not an image, or whose image
 * fails to load. Decorative by default.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadItemPreview(props: FileUploadItemPreviewProps): JSX.Element {
  const context = itemContext.use()
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  createEffect(
    () => context.item,
    (item) => (instance.api as unknown as FileUploadApi).attachPreview(item),
  )
  return useFileUploadItemPart('itemPreview', props as UsePartProps, 'img')
}

export interface FileUploadItemPreviewState {
  /**
   * Whether the image is loading, loaded, or failed to load.
   */
  status: 'loading' | 'loaded' | 'error'
}

export interface FileUploadItemPreviewProps
  extends
    PartProps<FileUploadItemPreviewState>,
    Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, 'class' | 'style' | 'ref' | 'children' | 'alt'> {
  /**
   * The image's text alternative. Empty by default, so the image is decorative beside the name.
   * @default ''
   */
  alt?: string | undefined
}

export namespace FileUploadItemPreview {
  export type State = FileUploadItemPreviewState
  export type Props = FileUploadItemPreviewProps
}
