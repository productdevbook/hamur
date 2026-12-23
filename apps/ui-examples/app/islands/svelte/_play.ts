import { createSubscriber } from 'svelte/reactivity'
import { onPlay, propsOf, type PartProps } from '#examples/play'

const subscribe = createSubscriber((update) => onPlay('svelte', update))

export const play = (part: string, own?: PartProps | boolean): PartProps => {
  subscribe()
  return propsOf('svelte', part, own)
}
