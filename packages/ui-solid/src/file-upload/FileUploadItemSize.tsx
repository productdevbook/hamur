import { createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fileUploadPrimitive, getFileUploadItemSize } from '@hamur/ui-dom/file-upload'
import type { FileUploadOptions } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { itemContext, useFileUploadItemPart } from './context'

const selectLocale = (_: unknown, options: FileUploadOptions) => options.formatLocale

/**
 * The file's size, in decimal units formatted with `locale` ("1.23 MB").
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadItemSize(props: FileUploadItemSizeProps): JSX.Element {
  itemContext.use()
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  const locale = useSelect(instance, selectLocale)
  return useFileUploadItemPart('itemSize', props as UsePartProps, 'span', (context) => {
    const formatted = createMemo(() =>
      getFileUploadItemSize({ formatLocale: locale() } as FileUploadOptions, context.item.file),
    )
    return {
      get children() {
        const child = props.children
        // A function without parameters is an accessor of JSX, not a function of the size.
        if (typeof child === 'function' && child.length > 0) {
          return (child as (formattedSize: string, bytes: number) => JSX.Element)(
            formatted(),
            context.item.file.size,
          )
        }
        return child === undefined ? formatted() : child
      },
    }
  })
}

export interface FileUploadItemSizeState {}

export interface FileUploadItemSizeProps
  extends
    Omit<PartProps<FileUploadItemSizeState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The text, or a function of the formatted size and the size in bytes.
   */
  children?: JSX.Element | ((formattedSize: string, bytes: number) => JSX.Element) | undefined
}

export namespace FileUploadItemSize {
  export type State = FileUploadItemSizeState
  export type Props = FileUploadItemSizeProps
}
