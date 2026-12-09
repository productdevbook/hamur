import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

const tick = () => new Promise((resolve) => setTimeout(resolve))

export interface SegmentFieldCase {
  /** The component's id: its root is `hamur-<id>`. */
  readonly id: string
  /** The root's attributes besides `name`, `id` and `locale`. */
  readonly attributes?: string
  /** The default, the `value` property written before the root upgrades. */
  readonly initial: string
  /** The digits typed from the first segment on, and the value they make. */
  readonly typed: string
  readonly value: string
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

/** The form association of a segment field: submission, validity, reset, a disabled fieldset, a label. */
export function describeSegmentFieldForm({
  id,
  attributes = '',
  initial,
  typed,
  value,
}: SegmentFieldCase) {
  const tag = `hamur-${id}`

  function mount({ around = '$', required = false, empty = false } = {}) {
    const template = document.createElement('template')
    template.innerHTML = `<form>${around.replace(
      '$',
      `<label for="when">When</label><${tag} id="when" name="when" locale="en-US" ${attributes}${
        required ? ' required' : ''
      }><${tag}-input></${tag}-input><${tag}-clear><button>Clear</button></${tag}-clear></${tag}>`,
    )}</form>`
    const root = template.content.querySelector(tag) as HTMLElement & { value: string | null }
    if (!empty) root.value = initial
    const container = document.createElement('div')
    container.append(template.content)
    document.body.append(container)
    return {
      form: container.querySelector('form')!,
      root: container.querySelector(tag) as HTMLElement & {
        readonly validity: ValidityState
        checkValidity(): boolean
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
      const { form, root, segments } = mount({ required: true, empty: true })
      await tick()
      expect(root.validity.valueMissing).toBe(true)
      expect(form.checkValidity()).toBe(false)
      await userEvent.click(segments()[0])
      await userEvent.keyboard(typed)
      await tick()
      expect(root.validity.valid).toBe(true)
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

    it('is disabled and not submitted inside a disabled fieldset', async () => {
      const { form, segments } = mount({ around: '<fieldset disabled>$</fieldset>' })
      await tick()
      expect(submitted(form)).toEqual([])
      for (const segment of segments()) expect(segment.disabled).toBe(true)
    })

    it('focuses its first empty segment from a label pointing at it', async () => {
      const { container, segments } = mount({ empty: true })
      await tick()
      await userEvent.click(container.querySelector('label')!)
      expect(document.activeElement).toBe(segments()[0])
    })
  })
}
