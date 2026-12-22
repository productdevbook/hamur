import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

const tick = () => new Promise((resolve) => setTimeout(resolve))

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

export interface PickerCase {
  /** The component's id: its root is `hamur-<id>`. */
  readonly id: string
  /** The default, the `value` property written before the root upgrades. */
  readonly initial: string
  /** The digits typed from the first segment on, and the value they make. */
  readonly typed: string
  readonly value: string
}

/** The form association of a picker's segment Control: submission, validity, reset, a disabled fieldset. */
export function describePickerForm({ id, initial, typed, value }: PickerCase) {
  const tag = `hamur-${id}`

  function mount({ around = '$', required = false, empty = false, late = false } = {}) {
    const template = document.createElement('template')
    template.innerHTML = `<form>${around.replace(
      '$',
      `<${tag} name="when" locale="en-US" today="2026-11-07"${required ? ' required' : ''}>
        <${tag}-control aria-label="When"><${tag}-input></${tag}-input>
          <${tag}-clear><button type="button">Clear</button></${tag}-clear></${tag}-control>
      </${tag}>`,
    )}</form>`
    const root = template.content.querySelector(tag) as HTMLElement & { value: string | null }
    if (!empty) root.value = initial
    const control = root.querySelector(`${tag}-control`)!
    if (late) control.remove()
    const container = document.createElement('div')
    container.append(template.content)
    document.body.append(container)
    return {
      form: container.querySelector('form')!,
      root,
      control: control as HTMLElement & {
        readonly validity: ValidityState
      },
      segments: () => [...container.querySelectorAll<HTMLInputElement>(`${tag}-segment > input`)],
      container,
    }
  }

  describe(`${id} form association`, () => {
    it('has no hidden input and submits the value under its name', async () => {
      const { form, segments, container } = mount()
      await tick()
      expect(container.querySelectorAll('input').length).toBe(segments().length)
      expect(submitted(form)).toEqual([['when', initial]])
      await userEvent.click(container.querySelector('button')!)
      await tick()
      expect(submitted(form)).toEqual([['when', '']])
      await userEvent.click(segments()[0])
      await userEvent.keyboard(typed)
      await tick()
      expect(submitted(form)).toEqual([['when', value]])
    })

    it('is invalid while required and empty, valid once filled', async () => {
      const { form, control, segments } = mount({ required: true, empty: true })
      await tick()
      expect(control.validity.valueMissing).toBe(true)
      expect(form.checkValidity()).toBe(false)
      await userEvent.click(segments()[0])
      await userEvent.keyboard(typed)
      await tick()
      expect(control.validity.valid).toBe(true)
      expect(form.checkValidity()).toBe(true)
    })

    it('goes back to its default on reset', async () => {
      const { form, segments } = mount()
      await tick()
      await userEvent.click(segments()[0])
      await userEvent.keyboard(typed)
      await tick()
      expect(submitted(form)).toEqual([['when', value]])
      form.reset()
      await tick()
      expect(submitted(form)).toEqual([['when', initial]])
    })

    it('restores the picker default when the Control mounted after a value change', async () => {
      const { form, root, control } = mount({ late: true })
      await tick()
      root.value = value
      await tick()
      root.append(control)
      await tick()
      expect(submitted(form)).toEqual([['when', value]])
      form.reset()
      await tick()
      expect(root.value).toBe(initial)
      expect(submitted(form)).toEqual([['when', initial]])
    })

    it('is disabled and not submitted inside a disabled fieldset', async () => {
      const { form, segments } = mount({ around: '<fieldset disabled>$</fieldset>' })
      await tick()
      expect(submitted(form)).toEqual([])
      for (const segment of segments()) expect(segment.disabled).toBe(true)
    })
  })
}

const entries = (range: { start: string; end: string }) => [
  ['stay-start', range.start],
  ['stay-end', range.end],
]

export interface RangePickerCase {
  readonly id: string
  readonly initial: { start: string; end: string }
  /** The digits typed into the start Input's first segment, then the end Input's. */
  readonly typed: readonly [string, string]
  readonly value: { start: string; end: string }
}

/** The form association of a range picker: `name-start` and `name-end`, validity, reset, a disabled fieldset. */
export function describeRangePickerForm({ id, initial, typed, value }: RangePickerCase) {
  const tag = `hamur-${id}`

  function mount({ around = '$', required = false, empty = false } = {}) {
    const template = document.createElement('template')
    template.innerHTML = `<form>${around.replace(
      '$',
      `<${tag} name="stay" locale="en-US" today="2026-11-07"${required ? ' required' : ''}>
        <${tag}-control aria-label="Stay">
          <${tag}-input type="start"></${tag}-input>
          <${tag}-separator>–</${tag}-separator>
          <${tag}-input type="end"></${tag}-input>
        </${tag}-control>
      </${tag}>`,
    )}</form>`
    const root = template.content.querySelector(tag) as HTMLElement & {
      value: { start: string; end: string } | null
    }
    if (!empty) root.value = initial
    const container = document.createElement('div')
    container.append(template.content)
    document.body.append(container)
    const segments = (end: 'start' | 'end') => [
      ...container.querySelectorAll<HTMLInputElement>(
        `${tag}-input[type="${end}"] ${tag}-field-segment > input`,
      ),
    ]
    return {
      form: container.querySelector('form')!,
      root: root as unknown as HTMLElement & { readonly validity: ValidityState },
      segments,
      container,
    }
  }
  async function fill(segments: (type: 'start' | 'end') => HTMLInputElement[]) {
    await userEvent.click(segments('start')[0])
    await userEvent.keyboard(typed[0])
    await userEvent.click(segments('end')[0])
    await userEvent.keyboard(typed[1])
    await tick()
  }

  describe(`${id} form association`, () => {
    it('has no hidden input and submits the start and the end under name-start and name-end', async () => {
      const { form, segments, container } = mount()
      await tick()
      expect(container.querySelectorAll('input').length).toBe(
        segments('start').length + segments('end').length,
      )
      expect(submitted(form)).toEqual(entries(initial))
      await fill(segments)
      expect(submitted(form)).toEqual(entries(value))
    })

    it('is invalid while required and empty, valid once both ends are filled', async () => {
      const { form, root, segments } = mount({ required: true, empty: true })
      await tick()
      expect(root.validity.valueMissing).toBe(true)
      expect(form.checkValidity()).toBe(false)
      await fill(segments)
      expect(root.validity.valid).toBe(true)
      expect(form.checkValidity()).toBe(true)
    })

    it('goes back to its default on reset', async () => {
      const { form, segments } = mount()
      await tick()
      await fill(segments)
      expect(submitted(form)).toEqual(entries(value))
      form.reset()
      await tick()
      expect(submitted(form)).toEqual(entries(initial))
    })

    it('keeps both ends when an ancestor cancels the reset', async () => {
      const { form, segments } = mount()
      await tick()
      await fill(segments)
      expect(submitted(form)).toEqual(entries(value))
      const cancel = (event: Event) => event.preventDefault()
      document.addEventListener('reset', cancel)
      try {
        form.reset()
        await tick()
        expect(submitted(form)).toEqual(entries(value))
      } finally {
        document.removeEventListener('reset', cancel)
      }
    })

    it('is disabled and not submitted inside a disabled fieldset', async () => {
      const { form, segments } = mount({ around: '<fieldset disabled>$</fieldset>' })
      await tick()
      expect(submitted(form)).toEqual([])
      for (const segment of [...segments('start'), ...segments('end')])
        expect(segment.disabled).toBe(true)
    })
  })
}
