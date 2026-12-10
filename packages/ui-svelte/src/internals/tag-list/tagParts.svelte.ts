import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getTagPartTag, warnTagPartOutsideTag } from '@hamur/ui-dom/tag-list'
import type { TagPartTag } from '@hamur/ui-dom/tag-list'
import { attachRootAfterParts } from '../lateRoot.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }
type TagDefaults = Parameters<typeof getTagPartTag>[1]

const tagKey = Symbol('TagListTag')

interface TagContext {
  readonly tag: TagPartTag
}

/** The Tag the part is placed in, which each part inside it passes to its slot as `tag`. */
export const useTagContext = () => getContext<TagContext | undefined>(tagKey)

/** The roots shadow the Tag of an enclosing component: only its own Tags are theirs. */
export const clearTagContext = () => setContext(tagKey, undefined)

/** A Tag is keyed by its part's id; the parts inside it read its `TagPartTag` from the context. */
export const useTagListTag =
  (defaults: TagDefaults) =>
  (slotProps: () => Props, rest: () => Props, uid: string): Hooked => {
    const tag = $derived(getTagPartTag({ ...slotProps(), key: uid }, defaults))
    setContext(tagKey, {
      get tag() {
        return tag
      },
    })
    return { slot: () => ({ ...slotProps(), key: uid }), rest }
  }

/** TagContent, TagText and TagRemove: keyed by their own part's id, with the Tag they are in. */
export function useTagListPart(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const context = useTagContext()
  return { slot: () => ({ ...slotProps(), key: uid, tag: context?.tag }), rest }
}

/** The TagRemove's `id` and `aria-label` join the TagText's in its name: the slot writes them. */
export function useTagListRemove(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const context = useTagContext()
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      tag: context?.tag,
      id: rest().id,
      'aria-label': rest()['aria-label'],
    }),
    rest,
  }
}

/** A TagEditInput outside a Tag is never present, so its binding never runs: it warns from here. */
export function useTagEditInput(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const context = useTagContext()
  $effect(() => {
    if (!context) untrack(() => warnTagPartOutsideTag('TagsInput', 'TagEditInput'))
  })
  return useTagListPart(slotProps, rest, uid)
}

/**
 * The root attaches after its Tags. With `observeOrder` its list reads their order again when the
 * app reorders them (a keyed move leaves them mounted, so no part updates).
 */
export function attachTagRoot(instance: AnyInstance, observeOrder: boolean) {
  if (instance.host.env === 'server') return
  const api = instance.api as unknown as {
    attachRoot(element: HTMLElement, part: unknown): () => void
    runtime: { controller: { list: { syncOrder(): void } } }
  }
  const attach = api.attachRoot
  if (observeOrder) {
    api.attachRoot = (element, part) => {
      const observer = new MutationObserver(() => api.runtime.controller.list.syncOrder())
      observer.observe(element, { childList: true, subtree: true })
      const release = attach(element, part)
      return () => {
        observer.disconnect()
        release()
      }
    }
  }
  attachRootAfterParts(instance)
}
