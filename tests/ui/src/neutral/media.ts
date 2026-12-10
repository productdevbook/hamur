import { vi } from 'vitest'
import { act } from '@mui/internal-test-utils'

type ChangeListener = (event: { matches: boolean; media: string }) => void

const REDUCED_MOTION = '(prefers-reduced-motion:reduce)'
const listeners = new Set<ChangeListener>()
let reduced = false

export function stubReducedMotion(reduce: boolean) {
  reduced = reduce
  listeners.clear()
  vi.stubGlobal('matchMedia', (query: string) => {
    const isReducedMotion = query.replace(/\s/g, '') === REDUCED_MOTION
    return {
      get matches() {
        return isReducedMotion && reduced
      },
      media: query,
      onchange: null,
      addEventListener(type: string, listener: ChangeListener) {
        if (isReducedMotion && type === 'change') {
          listeners.add(listener)
        }
      },
      removeEventListener(type: string, listener: ChangeListener) {
        if (type === 'change') {
          listeners.delete(listener)
        }
      },
      addListener(listener: ChangeListener) {
        if (isReducedMotion) {
          listeners.add(listener)
        }
      },
      removeListener(listener: ChangeListener) {
        listeners.delete(listener)
      },
      dispatchEvent: () => false,
    }
  })
}

export async function setReducedMotion(reduce: boolean) {
  reduced = reduce
  await act(async () => {
    for (const listener of Array.from(listeners)) {
      listener({ matches: reduce, media: '(prefers-reduced-motion: reduce)' })
    }
  })
}
