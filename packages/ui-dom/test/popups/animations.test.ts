// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { afterAnimations, createAnimationsFinished } from '../../src/popups/animations'

const flags = globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

function animated() {
  const element = document.createElement('div')
  let finish!: () => void
  let replace!: (reason: unknown) => void
  const play = () => {
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve
      replace = reject
    })
    element.getAnimations = () => [{ finished } as unknown as Animation]
  }
  play()
  return { element, play, finish: () => finish(), replace: () => replace(new Error('canceled')) }
}

it('owns only the observer while waiting for the starting style', () => {
  const { element } = animated()
  element.setAttribute('data-starting-style', '')
  const controller = new AbortController()
  const listen = vi.spyOn(controller.signal, 'addEventListener')
  afterAnimations(element, true, vi.fn(), controller.signal)
  controller.abort()
  expect(listen).toHaveBeenCalledTimes(1)
})

describe('createAnimationsFinished', () => {
  const disabled = flags.BASE_UI_ANIMATIONS_DISABLED
  beforeEach(() => {
    flags.BASE_UI_ANIMATIONS_DISABLED = false
  })
  afterEach(() => {
    flags.BASE_UI_ANIMATIONS_DISABLED = disabled
  })

  it('waits for the animation that replaces a canceled one', async () => {
    const { element, play, finish, replace } = animated()
    const done = vi.fn()
    createAnimationsFinished({ getElement: () => element }).run(done)
    await frame()
    replace()
    play()
    await settle()
    expect(done).not.toHaveBeenCalled()
    finish()
    await settle()
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('does not call back after cancel, once the animations are being waited for', async () => {
    const { element, finish } = animated()
    const done = vi.fn()
    const wait = createAnimationsFinished({ getElement: () => element })
    wait.run(done)
    await frame()
    wait.cancel()
    finish()
    await settle()
    expect(done).not.toHaveBeenCalled()
  })

  it('calls back only the last request', async () => {
    const { element, finish } = animated()
    const first = vi.fn()
    const second = vi.fn()
    const wait = createAnimationsFinished({ getElement: () => element })
    wait.run(first)
    await frame()
    wait.run(second)
    await frame()
    finish()
    await settle()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})
