import { createAttachmentKey } from 'svelte/attachments'
import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { FileUploadFieldLink } from '@hamur/ui-dom/file-upload'
import type { FileUploadApi, FileUploadPartItem } from '@hamur/ui-dom/file-upload'
import { resolveFormatLocale } from '../internals/formatLocale'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useIsHydrating,
  useLabelableContext,
  useLabelableId,
} from '../internals/internals.svelte'
import { useInstance } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const zoneKey = Symbol('FileUploadDropzone')
const listKey = Symbol('FileUploadList')
const itemKey = Symbol('FileUploadItem')
const inputRefKey = Symbol('FileUploadInputRef')

const NAME = 'file-upload'

interface ItemContext {
  readonly item: FileUploadPartItem
}

/** Sizes and counts are formatted with a fixed locale until the hydration is done, so the markup matches the server's. */
export function useFileUploadRootOptions(uid: string, authored: () => Props) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  return () => ({ formatLocale: resolveFormatLocale(authored().locale, hydrating.value) })
}

/** The Root is its Field's control: the link registers the files under the file input's id. */
export function useFileUploadRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  setContext(zoneKey, undefined)
  setContext(listKey, undefined)
  setContext(itemKey, undefined)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const id = useLabelableId({ id: () => options().id })
  const link = new FileUploadFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({ id: id.value, field, form, labelable, scope: undefined })
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    $effect(() => {
      void [value.value, options()]
      link.sync(input as never)
    })
  }
  setContext(inputRefKey, () => restProps().inputRef)
  return () => {
    const { inputRef: _inputRef, ...rest } = restProps()
    return rest
  }
}

/** The Root's `inputRef`, which the file input takes. */
export const useFileUploadInputRef = () =>
  getContext<() => unknown>(inputRefKey) ?? (() => undefined)

/** A Dropzone shares its key with the Triggers inside it. */
export function useFileUploadDropzone(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  setContext(zoneKey, uid)
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

export function useFileUploadTrigger(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const zone = getContext<string | undefined>(zoneKey)
  return { slot: () => ({ ...slotProps(), key: uid, zone }), rest }
}

/** The Items inside a List know whether it lists the rejections. */
export function useFileUploadList(slotProps: () => Props, rest: () => Props): Hooked {
  setContext(listKey, {
    get rejected() {
      return Boolean(slotProps().rejected)
    },
  })
  return { slot: slotProps, rest }
}

function requireRoot() {
  const instance = useInstance(NAME)
  if (!instance) {
    throw new Error(
      'Base UI: FileUploadRootContext is missing. FileUpload parts must be placed within <FileUpload.Root>.',
    )
  }
  return instance
}

/** An Item is keyed by its part's id; the parts inside it read its `FileUploadPartItem` from the context. */
export function useFileUploadItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  const list = getContext<{ readonly rejected: boolean } | undefined>(listKey)
  const rejected = () => list?.rejected ?? false
  const item = $derived<FileUploadPartItem>({
    key: uid,
    file: slotProps().file as File,
    rejected: rejected(),
  })
  setContext(itemKey, {
    get item() {
      return item
    },
  } satisfies ItemContext)
  return { slot: () => ({ ...slotProps(), key: uid, rejected: rejected() }), rest }
}

/** The Item the part is placed in, which it passes to its slot as `item`. */
export function useFileUploadItemContext(): ItemContext {
  requireRoot()
  const context = getContext<ItemContext | undefined>(itemKey)
  if (!context) {
    throw new Error(
      'Base UI: FileUploadItemContext is missing. FileUpload item parts must be placed within <FileUpload.Item>.',
    )
  }
  return context
}

export function useFileUploadItemPart(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const context = useFileUploadItemContext()
  return { slot: () => ({ ...slotProps(), key: uid, item: context.item }), rest }
}

/** The thumbnail's URL is made once the Item's element is bound, after each commit with a new item. */
export function useFileUploadItemPreview(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const instance = requireRoot()
  const context = useFileUploadItemContext()
  $effect(() => {
    const item = context.item
    return untrack(() => (instance.api as unknown as FileUploadApi).attachPreview(item))
  })
  return useFileUploadItemPart(slotProps, rest, uid)
}

/** A snippet's content cannot be read before it renders: text in the button names it, read after the children render. */
function useButtonText(rest: () => Props) {
  let named = $state(false)
  const key = createAttachmentKey()
  const read = (node: Element) => {
    void rest().children
    named = untrack(() => (node.textContent ?? '').trim() !== '')
  }
  return {
    get text() {
      return named ? 'text' : ''
    },
    rest: () => ({ ...rest(), [key]: read }),
  }
}

export function useFileUploadItemRemove(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const context = useFileUploadItemContext()
  const label = useButtonText(rest)
  return {
    slot: () => ({ ...slotProps(), key: uid, item: context.item, text: label.text }),
    rest: label.rest,
  }
}

export function useFileUploadClear(slotProps: () => Props, rest: () => Props): Hooked {
  const label = useButtonText(rest)
  return { slot: () => ({ ...slotProps(), text: label.text }), rest: label.rest }
}
