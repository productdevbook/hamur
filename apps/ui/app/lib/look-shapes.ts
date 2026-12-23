/** The shapes of the live looks beside the two lists of components: 157 and 134 of them, so they load at the reader's first sign. */
import { useEffect, useReducer } from 'react'
import { atFirstSign } from './first-sign'
import { firstLook, firstStyled } from './shapes/places'

const SETS = {
  peek: { load: () => import('./shapes/peek'), first: firstLook },
  styled: { load: () => import('./shapes/styled'), first: firstStyled },
}
type Set = keyof typeof SETS

const loaded: Partial<Record<Set, Record<string, string[]>>> = {}

/** The shape of `id`; the first look's until the set is here, which is a key or a field like most of them. */
export function useLookShape(set: Set, id: string): readonly string[] {
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (loaded[set]) return
    return atFirstSign(
      () =>
        void SETS[set].load().then(
          ({ shapes }) => {
            loaded[set] = shapes
            rerender()
          },
          () => {},
        ),
    )
  }, [set])
  return loaded[set]?.[id] ?? SETS[set].first
}
