import { For } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '../../solid/select.tsx'
import * as styles from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const items = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Cherry', value: 'cherry', disabled: true },
]

function Example(props: { open?: boolean; size?: 'sm' | 'default'; class?: string }) {
  return (
    <Select items={items} defaultOpen={props.open}>
      <SelectTrigger size={props.size} class={props.class}>
        <SelectValue placeholder="Pick a fruit" />
      </SelectTrigger>
      <SelectContent class="mt-7">
        <SelectGroup>
          <SelectLabel>Fruits</SelectLabel>
          <For each={items}>
            {(item) => (
              <SelectItem value={item.value} disabled={item.disabled}>
                {item.label}
              </SelectItem>
            )}
          </For>
        </SelectGroup>
        <SelectSeparator />
      </SelectContent>
    </Select>
  )
}

function selectItems() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
}

describe('Select', () => {
  it('renders the trigger with its classes, data-size and a hidden chevron, class last', async () => {
    await render(() => <Example size="sm" class="mt-7" />)
    const trigger = slot('select-trigger')!
    expect(trigger.getAttribute('class')).toBe(cn(styles.selectTriggerClassName, 'mt-7'))
    expect(trigger.getAttribute('data-size')).toBe('sm')
    const value = slot('select-value')!
    expect(value.getAttribute('class')).toBe(styles.selectValueClassName)
    expect(value.textContent).toBe('Pick a fruit')
    // Base UI marks the empty select, which the muted text keys on.
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    const icon = trigger.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.selectTriggerIconClassName)
  })

  it('gives every popup part its data-slot and classes while open', async () => {
    await render(() => <Example open />)
    const content = slot('select-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.selectContentClassName, 'mt-7'))
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-align-trigger')).toBe('true')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.selectContentPositionerClassName,
    )
    expect(slot('select-group')!.getAttribute('class')).toBe(styles.selectGroupClassName)
    expect(slot('select-label')!.getAttribute('class')).toBe(styles.selectLabelClassName)
    expect(slot('select-separator')!.getAttribute('class')).toBe(styles.selectSeparatorClassName)
    expect(selectItems()).toHaveLength(3)
    expect(selectItems()[0].getAttribute('class')).toBe(styles.selectItemClassName)
    expect(selectItems()[2].hasAttribute('data-disabled')).toBe(true)
  })

  it('opens from the trigger and selects an item, which shows its check indicator', async () => {
    await render(() => <Example />)
    const trigger = slot('select-trigger')!
    expect(slot('select-content')).toBe(null)
    await interact(() => trigger.click())
    expect(slot('select-content')!.hasAttribute('data-open')).toBe(true)

    const banana = selectItems()[1]
    await interact(() => banana.click())
    expect(slot('select-value')!.textContent).toBe('Banana')
    expect(trigger.hasAttribute('data-placeholder')).toBe(false)
  })

  it('marks the selected item and renders its indicator', async () => {
    await render(() => (
      <Select items={items} defaultValue="banana" defaultOpen>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <For each={items}>
            {(item) => <SelectItem value={item.value}>{item.label}</SelectItem>}
          </For>
        </SelectContent>
      </Select>
    ))
    const banana = selectItems()[1]
    expect(banana.hasAttribute('data-selected')).toBe(true)
    const text = banana.firstElementChild!
    expect(text.getAttribute('class')).toBe(styles.selectItemTextClassName)
    const indicator = banana.lastElementChild!
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('class')).toBe(styles.selectItemIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('class')).toBe(styles.selectIconClassName)
  })
})
