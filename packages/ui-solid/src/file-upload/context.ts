import { createContext, createUniqueId, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { FileUploadPartItem } from '@hamur/ui-dom/file-upload'
import { createPartContext } from '../internals/context'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The key of the Dropzone a Trigger is placed in. */
export const dropzoneContext = createPartContext<{ readonly key: string }>('')

export interface FileUploadListContext {
  /** Whether the list shows the last attempt's rejections. */
  readonly rejected: boolean
}

export const FileUploadListContextProvider = createContext<FileUploadListContext>({
  rejected: false,
})
export const useFileUploadListContext = () => useContext(FileUploadListContextProvider)

/** The Item a part is placed in, the `item` prop of the parts inside it. */
export const itemContext = createPartContext<{ readonly item: FileUploadPartItem }>(
  'Base UI: FileUploadItemContext is missing. FileUpload item parts must be placed within <FileUpload.Item>.',
)

/** A part placed in an Item (ItemPreview, ItemName, ItemSize, ItemError, ItemRemove). */
export function useFileUploadItemPart(
  slot: string,
  props: UsePartProps,
  tag: string,
  extra?: (context: { readonly item: FileUploadPartItem }) => object,
): JSX.Element {
  const context = itemContext.use()
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  return usePart(
    instance,
    slot,
    merge(
      props,
      {
        key: createUniqueId(),
        get item() {
          return context.item
        },
      },
      extra?.(context),
    ) as UsePartProps,
    tag,
  )
}
