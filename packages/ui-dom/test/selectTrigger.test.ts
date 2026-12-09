// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSelectSelectionState, SelectTriggerController } from '../src/select'

function release(target: HTMLElement) {
  target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
}

function setup() {
  document.body.innerHTML =
    '<button id="trigger"></button><div id="positioner"></div><div id="outside"></div>'
  const trigger = document.getElementById('trigger') as HTMLElement
  const positioner = document.getElementById('positioner') as HTMLElement
  const outside = document.getElementById('outside') as HTMLElement
  const closeOnCancelledOpen = vi.fn()
  const params = {
    open: false,
    alignItemWithTriggerActive: false,
    triggerElement: trigger,
    positionerElement: positioner,
    selection: createSelectSelectionState(),
    closeOnCancelledOpen,
    closeOnFocus: vi.fn(),
    forceMountItems: vi.fn(),
  }
  const controller = new SelectTriggerController(
    () => params,
    (event, element) => element.contains(event.target as Node),
  )
  return { trigger, positioner, outside, params, controller, closeOnCancelledOpen }
}

describe('SelectTriggerController', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('closes on a release outside that comes before the press timeout has run', () => {
    const { outside, controller, closeOnCancelledOpen } = setup()

    controller.handleMouseDown()
    release(outside)

    expect(closeOnCancelledOpen).toHaveBeenCalledTimes(1)
    controller.dispose()
  })

  it('stops listening after the release, so the next press outside is not taken', () => {
    const { outside, controller, closeOnCancelledOpen } = setup()

    controller.handleMouseDown()
    release(outside)
    expect(closeOnCancelledOpen).toHaveBeenCalledTimes(1)

    vi.runAllTimers()
    release(outside)

    expect(closeOnCancelledOpen).toHaveBeenCalledTimes(1)
    controller.dispose()
  })

  it('ignores a release on the trigger before the press timeout and keeps listening', () => {
    const { trigger, outside, controller, closeOnCancelledOpen } = setup()

    controller.handleMouseDown()
    // Firefox can fire a mouseup on the trigger upon mousedown.
    release(trigger)
    expect(closeOnCancelledOpen).not.toHaveBeenCalled()

    vi.runAllTimers()
    release(outside)

    expect(closeOnCancelledOpen).toHaveBeenCalledTimes(1)
  })

  it('stops listening after a release inside once the press timeout has run', () => {
    const { positioner, outside, controller, closeOnCancelledOpen } = setup()

    controller.handleMouseDown()
    vi.runAllTimers()
    release(positioner)
    release(outside)

    expect(closeOnCancelledOpen).not.toHaveBeenCalled()
  })

  it('stops listening when the popup closes before the press timeout has run', () => {
    const { outside, controller, closeOnCancelledOpen } = setup()

    controller.handleMouseDown()
    controller.syncOpen(false)
    vi.runAllTimers()
    release(outside)

    expect(closeOnCancelledOpen).not.toHaveBeenCalled()
  })
})
