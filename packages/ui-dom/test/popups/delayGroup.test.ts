import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createDelayGroup,
  releaseDelayGroup,
  syncDelayGroupClose,
  syncDelayGroupOpen,
} from '../../src/popups/delayGroup'
import type { DelayGroup } from '../../src/popups/delayGroup'

const DELAY = { open: 600, close: 0 }

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

/** A popup of the group, with the group's functions called in the order the tooltip calls them. */
function join(group: DelayGroup, id: string) {
  const openRef = { current: false }
  let open = false
  let cleanup: (() => void) | undefined
  const set = (next: boolean) => {
    if (open === next) return
    open = next
    openRef.current = next
    const options = {
      open,
      id,
      isOpen: () => open,
      openRef,
      member: { closeForSibling: () => set(false), setIsInstantPhase: () => {} },
    }
    cleanup?.()
    cleanup = syncDelayGroupClose(group, options)
    syncDelayGroupOpen(group, options)
  }
  return {
    show: () => set(true),
    hide: () => set(false),
    remove() {
      cleanup?.()
      releaseDelayGroup(group, id, openRef)
    },
  }
}

describe('delay group', () => {
  it('brings the delay back after the timeout when an earlier popup is removed meanwhile', () => {
    const group = createDelayGroup(DELAY, 400)
    const first = join(group, 'first')
    const second = join(group, 'second')
    first.show()
    first.hide()
    second.show()
    second.hide()
    first.remove()
    expect(group.delayRef.current).toEqual({ open: 0, close: 0 })

    vi.advanceTimersByTime(400)
    expect(group.currentIdRef.current).toBe(null)
    expect(group.delayRef.current).toEqual(DELAY)
  })

  it('brings the delay back after the timeout when the last closed popup is removed', () => {
    const group = createDelayGroup(DELAY, 400)
    const only = join(group, 'only')
    only.show()
    only.hide()
    only.remove()

    vi.advanceTimersByTime(400)
    expect(group.currentIdRef.current).toBe(null)
    expect(group.delayRef.current).toEqual(DELAY)
  })

  it('keeps the group while a popup reopened within the timeout is open', () => {
    const group = createDelayGroup(DELAY, 400)
    const only = join(group, 'only')
    only.show()
    only.hide()
    vi.advanceTimersByTime(200)
    only.show()

    vi.advanceTimersByTime(1000)
    expect(group.currentIdRef.current).toBe('only')
    expect(group.delayRef.current).toEqual({ open: 0, close: 0 })
  })
})
