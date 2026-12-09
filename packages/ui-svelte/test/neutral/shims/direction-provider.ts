import { useDirection as useDirectionValue } from '../../../src/direction-provider'
import { useDirection as useServerDirection } from '../../../src/direction-provider/index?bnssr'

export { DirectionProvider } from '../../../src/direction-provider'
export type { TextDirection } from '../../../src/direction-provider'

export function useDirection() {
  try {
    return useDirectionValue().value
  } catch {
    return useServerDirection().value
  }
}
