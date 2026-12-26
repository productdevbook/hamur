import { describe, expect, it, vi } from 'vitest'
import { ScrollArea } from '@base-ui/react/scroll-area'
import { createRenderer } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'

describe('Scroll Area dragging', () => {
  const { render } = createRenderer()

  it('releases the captured thumb when unmounted', async () => {
    const { unmount } = await render(
      <ScrollArea.Root>
        <ScrollArea.Viewport />
        <ScrollArea.Scrollbar keepMounted>
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    )
    const thumb = screen.getByTestId('thumb')
    thumb.setPointerCapture = vi.fn()
    thumb.hasPointerCapture = () => true
    thumb.releasePointerCapture = vi.fn()
    await fireEvent.pointerDown(thumb, { button: 0, pointerId: 7 })
    await unmount()
    expect(thumb.releasePointerCapture).toHaveBeenCalledWith(7)
  })

  it('restores snap when the thumb loses capture during a drag', async () => {
    await render(
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" style={{ scrollSnapType: 'y mandatory' }} />
        <ScrollArea.Scrollbar keepMounted>
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    )
    const thumb = screen.getByTestId('thumb')
    const viewport = screen.getByTestId('viewport')
    thumb.setPointerCapture = vi.fn()
    thumb.hasPointerCapture = () => false
    await fireEvent.pointerDown(thumb, { button: 0, pointerId: 7 })
    expect(viewport.style.scrollSnapType).toBe('none')
    await fireEvent(thumb, new PointerEvent('lostpointercapture', { pointerId: 7, bubbles: true }))
    expect(viewport.style.scrollSnapType).toBe('y mandatory')
  })
})
