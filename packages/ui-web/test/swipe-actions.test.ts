import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/swipe-actions/index'

afterEach(() => {
  document.body.innerHTML = ''
})

const settled = () => new Promise((resolve) => setTimeout(resolve))

async function mount() {
  document.body.innerHTML = `
    <hamur-swipe-actions>
      <hamur-swipe-actions-content>
        Report.pdf
        <hamur-swipe-actions-trigger><button>More</button></hamur-swipe-actions-trigger>
      </hamur-swipe-actions-content>
      <hamur-swipe-actions-actions>
        <hamur-swipe-actions-action><button>Archive</button></hamur-swipe-actions-action>
      </hamur-swipe-actions-actions>
    </hamur-swipe-actions>`
  await settled()
  const root = document.querySelector<HTMLElement>('hamur-swipe-actions')!
  const [trigger, action] = Array.from(document.querySelectorAll('button'))
  return { root, trigger, action }
}

describe('SwipeActions web', () => {
  it('opens from the Trigger and closes from an Action, reporting both', async () => {
    const { root, trigger, action } = await mount()
    const changed = vi.fn((event: Event) => (event as CustomEvent).detail.value)
    root.addEventListener('opensidechange', changed)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    trigger.click()
    await settled()
    expect(root.getAttribute('data-open')).toBe('end')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    action.click()
    await settled()
    expect(root.hasAttribute('data-open')).toBe(false)
    expect(changed.mock.results.map((result) => result.value)).toEqual(['end', null])
  })
})
