'use client'
import * as React from 'react'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { FileUploadApi } from '@hamur/ui-dom/file-upload'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, useRootInstance } from '../../internals/primitive'
import { useFileUploadItem, useFileUploadItemPart } from '../item/FileUploadItemContext'

/**
 * A thumbnail of an image file, from an object URL created after mount and revoked when the file
 * changes or the part unmounts. Renders nothing for a file that is not an image, or whose image
 * fails to load. Decorative by default.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadItemPreview = function FileUploadItemPreview(
  props: FileUploadItemPreview.Props,
) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  const item = useFileUploadItem()
  React.useEffect(
    () => (instance.api as unknown as FileUploadApi).attachPreview(item),
    [instance, item],
  )
  return useFileUploadItemPart('itemPreview', props as object, 'img', item)
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadItemPreview.Props, 'ref'> & React.RefAttributes<HTMLImageElement>
>

export interface FileUploadItemPreviewState {
  /**
   * Whether the image is loading, loaded, or failed to load.
   */
  status: 'loading' | 'loaded' | 'error'
}

export interface FileUploadItemPreviewProps extends BaseUIComponentProps<
  'img',
  FileUploadItemPreviewState
> {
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
