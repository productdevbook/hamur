import { describe, expect, it } from 'vitest'
import { createEffects } from '../../src/popups/popupRuntime'

describe('createEffects', () => {
  it('runs the effects whose deps changed when one is added, in order', () => {
    const effects = createEffects()
    const state = { a: 0, b: 0 }
    const order: string[] = []
    effects.add(
      () => [state.a],
      () => void order.push(`a${state.a}`),
    )
    effects.add(
      () => [state.b],
      () => void order.push(`b${state.b}`),
    )
    state.b = 1
    effects.add(
      () => [],
      () => void order.push('c'),
    )
    expect(order).toEqual(['a0', 'b0', 'b1', 'c'])
    state.a = 1
    effects.flush()
    expect(order).toEqual(['a0', 'b0', 'b1', 'c', 'a1'])
  })

  it('reads every effect once for the effects added during a hold', () => {
    const effects = createEffects()
    let reads = 0
    let runs = 0
    effects.hold(() => {
      for (let index = 0; index < 2000; index += 1) {
        effects.add(
          () => {
            reads += 1
            return [index]
          },
          () => {
            runs += 1
          },
        )
      }
      expect(runs).toBe(0)
    })
    expect(runs).toBe(2000)
    expect(reads).toBe(2000)
  })

  it('cleans up before an effect runs again and when it is removed', () => {
    const effects = createEffects()
    const state = { value: 0 }
    const log: string[] = []
    const remove = effects.add(
      () => [state.value],
      () => {
        const seen = state.value
        log.push(`run ${seen}`)
        return () => void log.push(`clean ${seen}`)
      },
    )
    state.value = 1
    effects.flush()
    remove()
    effects.flush()
    expect(log).toEqual(['run 0', 'clean 0', 'run 1', 'clean 1'])
  })

  it('runs an effect added by another effect in the same flush', () => {
    const effects = createEffects()
    const state = { open: false }
    const log: string[] = []
    effects.add(
      () => [state.open],
      () => {
        log.push(`outer ${state.open}`)
        if (!state.open) return undefined
        return effects.add(
          () => [],
          () => void log.push('inner'),
        )
      },
    )
    effects.add(
      () => [state.open],
      () => void log.push(`sibling ${state.open}`),
    )
    state.open = true
    effects.flush()
    expect(log).toEqual(['outer false', 'sibling false', 'outer true', 'sibling true', 'inner'])
  })

  it('skips an effect removed during a flush', () => {
    const effects = createEffects()
    const state = { value: 0 }
    const log: string[] = []
    let removeSecond = () => {}
    effects.add(
      () => [state.value],
      () => {
        log.push(`first ${state.value}`)
        if (state.value) removeSecond()
      },
    )
    removeSecond = effects.add(
      () => [state.value],
      () => void log.push(`second ${state.value}`),
    )
    state.value = 1
    effects.flush()
    expect(log).toEqual(['first 0', 'second 0', 'first 1'])
  })
})
