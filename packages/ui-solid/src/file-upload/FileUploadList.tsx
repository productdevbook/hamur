import { For, createComponent, createMemo, merge, omit, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fileUploadPrimitive } from '@hamur/ui-dom/file-upload'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { FileUploadListContextProvider } from './context'
import type { FileUploadListContext } from './context'

const selectValue = (state: { value: readonly File[] }) => state.value
const selectRejections = (state: { rejections: readonly { file: File }[] }) => state.rejections

/**
 * The files of the value, or with `rejected` the files of the last attempt that were not added.
 * The element stays when the list is empty.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadList(props: FileUploadListProps): JSX.Element {
  const instance = useRootInstance(fileUploadPrimitive, 'FileUpload')
  const rejected = () => props.rejected ?? false
  const value = useSelect(instance, selectValue)
  const rejections = useSelect(instance, selectRejections)
  const files = createMemo(() =>
    rejected() ? rejections().map((rejection) => rejection.file) : value(),
  )
  const context: FileUploadListContext = {
    get rejected() {
      return rejected()
    },
  }
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = props.children
      // A function without parameters is an accessor of JSX, not a function of each file.
      if (typeof child === 'function' && child.length > 0) {
        const render = child as (file: File, index: Accessor<number>) => JSX.Element
        return (
          <For each={files()}>
            {(file: File, index: Accessor<number>) => untrack(() => render(file, index))}
          </For>
        )
      }
      return child
    },
  })
  return createComponent(FileUploadListContextProvider, {
    value: context,
    get children() {
      return usePart(instance, 'list', part as UsePartProps, 'ul')
    },
  })
}

export interface FileUploadListState {
  /**
   * Whether the list shows the last attempt's rejections.
   */
  rejected: boolean
  /**
   * Whether the list has no files.
   */
  empty: boolean
}

export interface FileUploadListProps
  extends
    Omit<PartProps<FileUploadListState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the list shows the files of the last attempt that were not added, instead of the
   * value.
   * @default false
   */
  rejected?: boolean | undefined
  /**
   * The items, or a function of each file and its index that returns one. Called once per file,
   * which keeps its item while the list changes; `index` follows the file's place in the list.
   */
  children?: JSX.Element | ((file: File, index: Accessor<number>) => JSX.Element) | undefined
}

export namespace FileUploadList {
  export type State = FileUploadListState
  export type Props = FileUploadListProps
}
