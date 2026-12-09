'use client'
import * as React from 'react'
import type { FileUploadPartItem } from '@hamur/ui-dom/file-upload'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

/** The Item a part is placed in, the `item` prop of the parts inside it. */
export const FileUploadItemContext = React.createContext<FileUploadPartItem | undefined>(undefined)

export function useFileUploadItem() {
  const item = React.useContext(FileUploadItemContext)
  if (!item) {
    throw new Error(
      'Base UI: FileUploadItemContext is missing. FileUpload item parts must be placed within <FileUpload.Item>.',
    )
  }
  return item
}

/** A part placed in an Item (ItemPreview, ItemName, ItemSize, ItemError, ItemRemove). */
export function useFileUploadItemPart(
  slot: string,
  props: object,
  tag: string,
  item: FileUploadPartItem,
) {
  const instance = useRootInstance(instanceContext(fileUploadPrimitive), 'FileUpload')
  return usePart(instance, slot, { ...(props as UsePartProps), item, partKey: React.useId() }, tag)
}
