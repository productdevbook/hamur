import { expect, it, onTestFinished, vi } from 'vitest'
import { HoldDrag } from '../../../../packages/ui-dom/src/hold-drag'

function startDrag() {
  const capture = document.body.appendChild(document.createElement('div'))
  const onCancel = vi.fn()
  const onRelease = vi.fn()
  const drag = new HoldDrag({
    holdDelay: () => 0,
    threshold: 0,
    onMove: vi.fn(),
    onRelease,
    onCancel,
    onEscape: vi.fn(),
  })
  onTestFinished(() => {
    drag.end()
    capture.remove()
  })
  drag.start(new PointerEvent('pointerdown', { pointerId: 7, pointerType: 'touch' }), {
    capture,
    needsHold: false,
    data: {},
  })
  return { capture, onCancel, onRelease }
}

it('cancels a detached capture when the document receives lostpointercapture', () => {
  const { capture, onCancel, onRelease } = startDrag()
  capture.remove()
  document.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 8 }))
  expect(onCancel).not.toHaveBeenCalled()
  document.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 7 }))
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }))
  expect(onCancel).toHaveBeenCalledOnce()
  expect(onRelease).not.toHaveBeenCalled()
})

it('allows scrolling and text selection after Escape before the pointer lifts', () => {
  const { capture } = startDrag()
  const send = (type: string) =>
    capture.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))
  expect(send('touchmove')).toBe(false)
  expect(send('selectstart')).toBe(false)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
  expect(send('touchmove')).toBe(true)
  expect(send('selectstart')).toBe(true)
})

const moveTouch = (target: Element) =>
  target.dispatchEvent(new Event('touchmove', { bubbles: true, cancelable: true }))

it('does not cancel a second touch scrolling another surface', () => {
  const { capture } = startDrag()
  expect(moveTouch(capture)).toBe(false)
  expect(moveTouch(document.body)).toBe(true)
})
