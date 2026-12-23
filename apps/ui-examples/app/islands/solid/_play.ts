import { createSignal } from 'solid-js'
import { onPlay, propsOf, type PartProps } from '#examples/play'

const [version, setVersion] = createSignal(0)
onPlay('solid', () => setVersion((v) => v + 1))

export const play = (part: string, own?: PartProps | boolean): PartProps => {
  version()
  return propsOf('solid', part, own)
}
