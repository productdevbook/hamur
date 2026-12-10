import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ToggleGroupPartsFixture from './fixtures/ToggleGroupPartsFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(ToggleGroupPartsFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return { container, get }
}

describe('Svelte ToggleGroup', () => {
  it('renders a group with its state attributes', async () => {
    const { get } = await render({ multiple: true, orientation: 'vertical', disabled: true })
    const group = get('group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('data-orientation')).toBe('vertical')
    expect(group.hasAttribute('data-multiple')).toBe(true)
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(get('one').hasAttribute('data-disabled')).toBe(true)
  })

  it('presses the toggles whose value is in the group value', async () => {
    const { get } = await render({ defaultValue: ['two'] })
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
    expect(get('two').getAttribute('aria-pressed')).toBe('true')
    expect(get('two').hasAttribute('data-pressed')).toBe(true)
  })

  it('keeps one pressed toggle unless multiple is set', async () => {
    const onValueChange = vi.fn()
    const { get } = await render({ defaultValue: ['one'], onValueChange })

    get('two').click()
    await flush()

    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['two'])
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
    expect(get('two').getAttribute('aria-pressed')).toBe('true')

    get('two').click()
    await flush()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual([])
  })

  it('presses several toggles with multiple', async () => {
    const onValueChange = vi.fn()
    const { get } = await render({ multiple: true, defaultValue: ['one'], onValueChange })

    get('two').click()
    await flush()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['one', 'two'])

    get('one').click()
    await flush()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['two'])
  })

  it('keeps a controlled value', async () => {
    const { get } = await render({ value: ['one'], onValueChange: vi.fn() })

    get('two').click()
    await flush()

    expect(get('one').getAttribute('aria-pressed')).toBe('true')
    expect(get('two').getAttribute('aria-pressed')).toBe('false')
  })

  it('keeps the group value when onValueChange cancels', async () => {
    const onValueChange = vi.fn((_: string[], details: { cancel(): void }) => details.cancel())
    const { get } = await render({ onValueChange, defaultValue: [] })

    get('one').click()
    await flush()

    expect(get('one').getAttribute('aria-pressed')).toBe('false')
  })

  it('has one tab stop that moves with the arrow keys, Home and End', async () => {
    const user = userEvent.setup()
    const { get } = await render()

    expect(get('one').tabIndex).toBe(0)
    expect(get('two').tabIndex).toBe(-1)

    await user.tab()
    expect(document.activeElement).toBe(get('one'))

    await user.keyboard('[ArrowRight]')
    await flush()
    expect(document.activeElement).toBe(get('two'))
    expect(get('two').tabIndex).toBe(0)
    expect(get('one').tabIndex).toBe(-1)

    await user.keyboard('[End]')
    await flush()
    expect(document.activeElement).toBe(get('three'))

    // Loops from the last toggle to the first.
    await user.keyboard('[ArrowRight]')
    await flush()
    expect(document.activeElement).toBe(get('one'))

    await user.keyboard('[Tab]')
    expect(document.activeElement).toBe(get('outside'))
  })

  it('moves with the vertical arrows when vertical and does not loop without loopFocus', async () => {
    const user = userEvent.setup()
    const { get } = await render({ orientation: 'vertical', loopFocus: false })

    await user.tab()
    await user.keyboard('[ArrowRight]')
    await flush()
    expect(document.activeElement).toBe(get('one'))

    await user.keyboard('[ArrowUp]')
    await flush()
    expect(document.activeElement).toBe(get('one'))

    await user.keyboard('[ArrowDown]')
    await flush()
    expect(document.activeElement).toBe(get('two'))
  })

  it('skips a disabled toggle with the arrow keys', async () => {
    const user = userEvent.setup()
    const { get } = await render({ disabledValue: 'two' })

    await user.tab()
    await user.keyboard('[ArrowRight]')
    await flush()

    expect(document.activeElement).toBe(get('three'))
  })

  it('hands the roving tabindex to a toggle rendered through a render snippet', async () => {
    const { get } = await render({ renderToggle: true })
    expect(get('one').hasAttribute('data-rendered')).toBe(true)
    expect(get('one').getAttribute('tabindex')).toBe('0')
    expect(get('two').getAttribute('tabindex')).toBe('-1')
  })
})
