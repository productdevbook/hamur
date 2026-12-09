import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { tagGroupTagDefaults } from '@hamur/ui-dom/tag-group'
import { useDirection } from '../internals/direction.svelte'
import {
  attachTagRoot,
  clearTagContext,
  useTagListTag,
} from '../internals/tag-list/tagParts.svelte'

type Props = Record<string | symbol, any>

/** The Root's `direction` option: the text direction of the provider above it. */
export function useTagGroupRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

export function useTagGroupRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  clearTagContext()
  attachTagRoot(instance, true)
  return restProps
}

export const useTagGroupTag = useTagListTag(tagGroupTagDefaults)
