import { shallowRef } from 'vue'
import { onPlay, propsOf, type PartProps } from '#examples/play'

const version = shallowRef(0)
onPlay('vue', () => version.value++)

export const play = (part: string, own?: PartProps | boolean): PartProps => {
  void version.value
  return propsOf('vue', part, own)
}
