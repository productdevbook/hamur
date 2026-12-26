// The Image and Fallback call the primitive's api over their life, after the part was evaluated with its props.
import { untrack } from 'svelte'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import { useEffectOn } from '../internals/effects.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

const apiOf = () => {
  const instance = useInstance('avatar')
  return () => instance!.api as AvatarApi
}

export function useAvatarImage(slotProps: () => Props, restProps: () => Props) {
  const api = apiOf()
  // Svelte's attribute names (`srcset`, `crossorigin`, `referrerpolicy`) stand for the camelCase slot props.
  const slot = (): Props => {
    const own = slotProps()
    const { srcset, crossorigin, referrerpolicy } = restProps()
    return {
      ...own,
      srcSet: own.srcSet ?? srcset,
      crossOrigin: own.crossOrigin ?? crossorigin,
      referrerPolicy: own.referrerPolicy ?? referrerpolicy,
    }
  }
  const rest = () => {
    const { srcset, crossorigin, referrerpolicy, ...others } = restProps()
    return { alt: '', ...others }
  }

  $effect(() => api().mountImage())
  useEffectOn(
    () => {
      const { src, srcSet, sizes, crossOrigin, referrerPolicy, keepMounted } = slot()
      return [
        src,
        srcSet,
        sizes,
        crossOrigin,
        referrerPolicy,
        keepMounted,
        keepMounted ? restProps().render : undefined,
      ]
    },
    () => api().image(),
  )
  return { slot, rest }
}

export function useAvatarFallback(slotProps: () => Props, restProps: () => Props) {
  const api = apiOf()
  $effect(() => {
    void slotProps().delay
    return untrack(() => api().fallback())
  })
  return { slot: slotProps, rest: restProps }
}
