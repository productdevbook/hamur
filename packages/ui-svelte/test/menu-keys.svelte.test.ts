import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { configure, screen, waitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import MenuLongFixture from './fixtures/MenuLongFixture.svelte'

const evaluations = vi.hoisted(() => ({ count: 0 }))

vi.mock('@hamur/ui-core/primitive/index', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hamur/ui-core/primitive/index')>()
  const counted = new WeakSet<object>()
  return {
    ...actual,
    createInstance: (...args: Parameters<typeof actual.createInstance>) => {
      const instance = actual.createInstance(...args) as any
      const part = instance.part
      instance.part = (...partArgs: unknown[]) => {
        const handle = part.apply(instance, partArgs)
        if (!counted.has(handle)) {
          counted.add(handle)
          const evaluate = handle.evaluate
          handle.evaluate = (...evaluateArgs: unknown[]) => {
            evaluations.count += 1
            return evaluate.apply(handle, evaluateArgs)
          }
        }
        return handle
      }
      return instance
    },
  }
})

configure({ asyncUtilTimeout: 4000 })

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function openMenu(count: number) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(MenuLongFixture, { target: container, props: { count } })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  const user = userEvent.setup()
  await user.click(screen.getByTestId('trigger'))
  await waitFor(() => expect(screen.getAllByRole('menuitem')).toHaveLength(count))
  return user
}

const highlighted = () => document.querySelector('[data-highlighted]')

describe('Svelte Menu key navigation', () => {
  it('evaluates and writes only the two items a key moves between', async () => {
    const user = await openMenu(200)
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
    await waitFor(() => expect(highlighted()?.textContent).toBe('Item 2'))
    const records: MutationRecord[] = []
    const observer = new MutationObserver((list) => records.push(...list))
    observer.observe(document.body, { subtree: true, childList: true, attributes: true })
    evaluations.count = 0
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(highlighted()?.textContent).toBe('Item 3'))
    await tick()
    records.push(...observer.takeRecords())
    observer.disconnect()
    expect(
      records.map((record) => `${record.attributeName}:${record.target.textContent}`).sort(),
    ).toEqual([
      'data-highlighted:Item 2',
      'data-highlighted:Item 3',
      'tabindex:Item 2',
      'tabindex:Item 3',
    ])
    expect(evaluations.count).toBe(6)
  })

  it('keeps at most five nodes per item (the item and its anchors) in the popup, the cost of ordering the items by document position', async () => {
    await openMenu(200)
    const popup = screen.getByTestId('popup')
    const items = screen.getAllByRole('menuitem')
    const parent = items[0].parentElement!
    expect(items.every((item) => item.parentElement === parent)).toBe(true)
    expect(popup.contains(parent)).toBe(true)
    expect(parent.childNodes.length).toBeLessThanOrEqual(items.length * 5 + 8)
  })
})
