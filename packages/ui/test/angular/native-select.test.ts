import { afterEach, describe, expect, it } from 'vitest'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '../../angular/native-select/native-select.ts'
import * as styles from '../../styles/native-select.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('NativeSelect', () => {
  itRendersParts([
    {
      name: 'NativeSelect (wrapper)',
      imports: [NativeSelect],
      template: `<div uiNativeSelect class="mt-7"></div>`,
      slot: 'native-select-wrapper',
      tag: 'div',
      className: styles.nativeSelectWrapperClassName,
    },
    {
      name: 'NativeSelectOption',
      imports: [NativeSelectOption],
      template: `<select><option uiNativeSelectOption class="mt-7"></option></select>`,
      slot: 'native-select-option',
      tag: 'option',
      className: styles.nativeSelectOptionClassName,
    },
    {
      name: 'NativeSelectOptGroup',
      imports: [NativeSelectOptGroup],
      template: `<select><optgroup uiNativeSelectOptGroup class="mt-7"></optgroup></select>`,
      slot: 'native-select-optgroup',
      tag: 'optgroup',
      className: styles.nativeSelectOptGroupClassName,
    },
  ])

  it('renders a native select with its inputs and size, and a hidden chevron', async () => {
    await renderTemplate(
      [NativeSelect, NativeSelectOption],
      `<div uiNativeSelect size="sm" name="status" disabled value="done">
        <option uiNativeSelectOption value="todo">Todo</option>
        <option uiNativeSelectOption value="done">Done</option>
      </div>`,
    )
    const select = slot('native-select') as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect(classes(select)).toEqual(classesOf(styles.nativeSelectClassName))
    expect(select.name).toBe('status')
    expect(select.disabled).toBe(true)
    expect(select.value).toBe('done')
    expect(select.options).toHaveLength(2)
    expect(select.getAttribute('data-size')).toBe('sm')
    expect(slot('native-select-wrapper')!.getAttribute('data-size')).toBe('sm')
    const icon = slot('native-select-icon')!
    expect(icon.tagName.toLowerCase()).toBe('svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(classes(icon)).toEqual(classesOf(styles.nativeSelectIconClassName))
  })

  it('keeps the first option selected without a value', async () => {
    await renderTemplate(
      [NativeSelect, NativeSelectOption],
      `<div uiNativeSelect>
        <option uiNativeSelectOption value="todo">Todo</option>
        <option uiNativeSelectOption value="done">Done</option>
      </div>`,
    )
    expect((slot('native-select') as HTMLSelectElement).value).toBe('todo')
  })
})
