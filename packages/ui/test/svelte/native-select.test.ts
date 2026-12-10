import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/native-select.ts'
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '../../svelte/native-select'
import { unmountAll } from './mount.ts'
import { content, itRendersParts, mountGroup, slot } from './parts.ts'

afterEach(unmountAll)

describe('NativeSelect', () => {
  itRendersParts([
    {
      name: 'NativeSelect (wrapper)',
      Component: NativeSelect,
      slot: 'native-select-wrapper',
      tag: 'div',
      className: styles.nativeSelectWrapperClassName,
    },
    {
      name: 'NativeSelectOption',
      Component: NativeSelectOption,
      wrap: { Component: 'select' },
      slot: 'native-select-option',
      tag: 'option',
      className: styles.nativeSelectOptionClassName,
    },
    {
      name: 'NativeSelectOptGroup',
      Component: NativeSelectOptGroup,
      wrap: { Component: 'select' },
      slot: 'native-select-optgroup',
      tag: 'optgroup',
      className: styles.nativeSelectOptGroupClassName,
    },
  ])

  it('renders a native select with its props and size, and a hidden chevron', async () => {
    await mountGroup(NativeSelect, { size: 'sm', name: 'status', disabled: true, value: 'done' }, [
      { Component: NativeSelectOption, props: { value: 'todo', children: content('Todo') } },
      { Component: NativeSelectOption, props: { value: 'done', children: content('Done') } },
    ])
    const select = slot('native-select') as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect(select.getAttribute('class')).toBe(styles.nativeSelectClassName)
    expect(select.name).toBe('status')
    expect(select.disabled).toBe(true)
    expect(select.value).toBe('done')
    expect(select.getAttribute('data-size')).toBe('sm')
    expect(slot('native-select-wrapper')!.getAttribute('data-size')).toBe('sm')
    const icon = slot('native-select-icon')!
    expect(icon.tagName.toLowerCase()).toBe('svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.nativeSelectIconClassName)
  })
})
