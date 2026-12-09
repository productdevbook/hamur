import { afterEach, beforeEach, vi } from 'vitest'
import { act } from '@mui/internal-test-utils'

export const cssVariable = (element: HTMLElement, name: string) =>
  element.style.getPropertyValue(name).replace(/\s+/g, ' ').trim()

export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

export async function perform(run: () => void) {
  await act(async () => {
    run()
  })
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await Promise.resolve()
    }
  })
}

export function useWarningClock() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

export async function nextFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve())
    })
  })
}

export async function frames(count: number) {
  for (let index = 0; index < count; index += 1) {
    await nextFrame()
  }
}

export async function realWait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
