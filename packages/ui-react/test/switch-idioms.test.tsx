import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Switch } from '../src/switch'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return container.querySelector('[role="switch"]') as HTMLElement
}

const fire = (element: Element, event: Event) => act(async () => void element.dispatchEvent(event))
const key = (type: string, k: string) =>
  new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })

const HELD = ['onClick', 'onKeyDown', 'onKeyUp', 'onMouseDown', 'onPointerDown'] as const

async function interact(wrap: (element: React.ReactElement) => React.ReactElement) {
  const seen: string[] = []
  const onCheckedChange = vi.fn()
  const props: Record<string, unknown> = {}
  for (const name of [...HELD, 'onClickCapture', 'onPointerUp']) {
    props[name] = () => seen.push(name)
  }
  const element = await render(wrap(<Switch.Root {...props} onCheckedChange={onCheckedChange} />))
  await fire(element, new MouseEvent('pointerdown', { bubbles: true }))
  await fire(element, new MouseEvent('mousedown', { bubbles: true }))
  await fire(element, new MouseEvent('pointerup', { bubbles: true }))
  await fire(element, new MouseEvent('click', { bubbles: true, cancelable: true }))
  await fire(element, key('keydown', 'Enter'))
  await fire(element, key('keydown', ' '))
  await fire(element, key('keyup', ' '))
  return { seen, onCheckedChange }
}

describe('Switch: the idioms of the Switch before the primitive', () => {
  it.each([
    {
      name: 'its `disabled` prop',
      wrap: (el: React.ReactElement) => React.cloneElement(el, { disabled: true } as never),
    },
    {
      name: 'a disabled Field',
      wrap: (el: React.ReactElement) => <Field.Root disabled>{el}</Field.Root>,
    },
  ])(
    "does not call the author's click, key and down handlers when disabled by $name",
    async ({ wrap }) => {
      const { seen, onCheckedChange } = await interact(wrap)
      expect(seen).toEqual(['onPointerUp', 'onClickCapture'])
      expect(onCheckedChange).not.toHaveBeenCalled()
    },
  )

  it('calls them when enabled', async () => {
    const { seen, onCheckedChange } = await interact((el) => el)
    expect(seen).toEqual([
      'onPointerDown',
      'onMouseDown',
      'onPointerUp',
      'onClickCapture',
      'onClick',
      'onKeyDown',
      'onClickCapture',
      'onClick',
      'onKeyDown',
      'onKeyUp',
      'onClickCapture',
      'onClick',
    ])
    expect(onCheckedChange).toHaveBeenCalledTimes(3)
  })

  it("lets a `render` element's attribute and style win, its onClick running first", async () => {
    const seen: string[] = []
    const element = await render(
      <Switch.Root
        title="part"
        style={{ color: 'red' }}
        onClick={() => seen.push('part')}
        render={
          <em
            title="element"
            style={{ color: 'blue' }}
            onClick={(event: any) => {
              seen.push('element')
              event.preventBaseUIHandler()
            }}
          />
        }
      />,
    )
    expect(element.title).toBe('element')
    expect(element.style.color).toBe('blue')
    await act(async () => element.click())
    expect(seen).toEqual(['element'])
    expect(element.getAttribute('aria-checked')).toBe('false')
  })
})
