import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/context-menu/index'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ContextMenu web', () => {
  it('opens on a long touch press and marks the area while it is pending', async () => {
    document.body.innerHTML = `
      <hamur-context-menu>
        <hamur-context-menu-trigger data-testid="area">Area</hamur-context-menu-trigger>
        <hamur-context-menu-portal>
          <hamur-context-menu-positioner>
            <hamur-context-menu-popup><hamur-context-menu-item>Back</hamur-context-menu-item></hamur-context-menu-popup>
          </hamur-context-menu-positioner>
        </hamur-context-menu-portal>
      </hamur-context-menu>`
    const area = document.querySelector('[data-testid=area]')!
    await vi.waitFor(() => expect(area.getAttribute('data-slot')).toBe('context-menu-trigger'))
    expect(area.hasAttribute('data-pressing')).toBe(false)

    area.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 10,
        clientY: 10,
      }),
    )
    await vi.waitFor(() => expect(area.getAttribute('data-pressing')).toBe(''))
    expect(document.querySelector('hamur-context-menu-item')).toBeNull()

    await vi.waitFor(
      () => expect(document.querySelector('hamur-context-menu-item')).not.toBeNull(),
      {
        timeout: 2000,
      },
    )
    expect(area.hasAttribute('data-pressing')).toBe(false)
    area.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 10,
        clientY: 10,
      }),
    )
  })
})
