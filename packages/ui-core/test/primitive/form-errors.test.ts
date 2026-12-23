import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableActions } from '../../src/action'
import { createInstance } from '../../src/primitive'
import { formPrimitive } from '../../src/form'
import type { FormApi } from '../../src/form'
import { moveFormRows, trackFormRows } from '../../src/form-rows'
import type { FormRows } from '../../src/form-rows'
import { getRepeaterRename } from '../../src/repeater'

const setup = (errors: Record<string, string>) => {
  const element = {} as HTMLFormElement
  const instance = createInstance(formPrimitive, { host: { env: 'browser' }, options: { errors } })
  const api = instance.api as FormApi
  const detach = api.attachForm(element)
  const read = () => api.context(instance.state, instance.options).errors
  return { element, instance, api, detach, read }
}
const toB = (name: string) => (name === 'a' ? 'b' : name)

/** Moves a row of the form from `a` to `b`. */
function moveToB(element: HTMLFormElement | null) {
  let moved = false
  const rows = { follow: () => ({ prefix: '', getRename: () => (moved ? toB : null) }) }
  const stop = element && trackFormRows(element, rows)
  moveFormRows(element, () => {
    moved = true
  })
  stop?.()
}

/** Rows named `name.0`, `name.1`, … in the order of `ids`. */
function trackList(element: HTMLFormElement, name: string, ids: string[]) {
  const current = { name, ids }
  const rows: FormRows = {
    follow: () => {
      const before = { ...current }
      return {
        prefix: before.name,
        getRename: () => getRepeaterRename(before.name, before.ids, current.ids),
      }
    },
  }
  trackFormRows(element, rows)
  return (next: Partial<typeof current>) =>
    moveFormRows(element, () => {
      Object.assign(current, next)
    })
}

describe('moveFormRows', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('moves the errors of the Form that is attached to the element', () => {
    const { element, read } = setup({ a: 'A' })
    moveToB(element)
    expect(read()).toEqual({ b: 'A' })
  })

  it('leaves the next `errors` as they are given', () => {
    const { element, instance, read } = setup({ a: 'A' })
    moveToB(element)
    instance.update({ errors: { a: 'again' } })
    expect(read()).toEqual({ a: 'again' })
  })

  it('does nothing for no form, and for one that was detached', () => {
    const { element, detach, read } = setup({ a: 'A' })
    moveToB(null)
    detach()
    moveToB(element)
    expect(read()).toEqual({ a: 'A' })
  })

  it('does not focus an invalid field after a submit, as new errors do', () => {
    vi.stubGlobal('HTMLInputElement', class {})
    const focused: string[] = []
    const { element, instance, api, read } = setup({ a: 'A' })
    const control = { focus: () => focused.push('focus'), compareDocumentPosition: () => 0 }
    const field = {
      name: 'a',
      validityData: { state: { valid: true } },
      controlRef: { current: control },
      validate() {},
      getValue: () => '',
    }
    api.commit()
    api.context(instance.state, instance.options).formRef.current.fields.set('a', field as never)
    api.submit(new Event('submit', { cancelable: true }))
    field.validityData.state.valid = false
    moveToB(element)
    expect(read()).toEqual({ b: 'A' })
    api.commit()
    expect(focused).toEqual([])
    instance.update({ errors: { a: 'new' } })
    api.commit()
    expect(focused).toEqual(['focus'])
  })

  describe('of nested rows that change in one render', () => {
    const errors = {
      'teams.0.members.0': 'a1',
      'teams.0.members.1': 'a2',
      'teams.1.members.0': 'b1',
      'teams.1.members.1': 'b2',
    }

    it.each([{ first: 'inner' }, { first: 'outer' }])(
      'moves each error once with the $first rows first',
      ({ first }) => {
        const { element, read } = setup(errors)
        const outer = trackList(element, 'teams', ['a', 'b'])
        const a = trackList(element, 'teams.0.members', ['a1', 'a2'])
        const b = trackList(element, 'teams.1.members', ['b1', 'b2'])
        const changes = [
          () => a({ name: 'teams.1.members', ids: ['a2', 'a1'] }),
          () => b({ name: 'teams.0.members' }),
          () => outer({ ids: ['b', 'a'] }),
        ]
        for (const change of first === 'inner' ? changes : [...changes].reverse()) change()
        expect(read()).toEqual({
          'teams.0.members.0': 'b1',
          'teams.0.members.1': 'b2',
          'teams.1.members.0': 'a2',
          'teams.1.members.1': 'a1',
        })
      },
    )

    it('leaves the errors of the rows before to a list that came later', async () => {
      const { element, read } = setup({ 'teams.2.members.0': 'c1' })
      const outer = trackList(element, 'teams', ['a', 'b', 'c'])
      outer({ ids: ['a', 'c'] })
      expect(read()).toEqual({ 'teams.1.members.0': 'c1' })
      await Promise.resolve()
      outer({ ids: ['a', 'c', 'd'] })
      const d = trackList(element, 'teams.2.members', ['d1', 'd2'])
      d({ ids: ['d2'] })
      expect(read()).toEqual({ 'teams.1.members.0': 'c1' })
    })
  })

  it('gives the errors a submit answers with to the rows it sent', async () => {
    enableActions()
    vi.stubGlobal('HTMLInputElement', class {})
    let answer!: (result: unknown) => void
    const { element, instance, api, read } = setup({})
    const lines = trackList(element, 'lines', ['a', 'b', 'c'])
    instance.update({
      submitAction: () =>
        new Promise((resolve) => {
          answer = resolve
        }),
    } as never)
    api.submit(new Event('submit', { cancelable: true }))
    lines({ ids: ['b', 'a'] })
    answer({
      errors: { 'lines.0.price': 'A', 'lines.1.price': 'B', 'lines.2.price': 'C', other: 'O' },
    })
    await new Promise((resolve) => {
      setTimeout(resolve)
    })
    expect(read()).toEqual({ 'lines.1.price': 'A', 'lines.0.price': 'B', other: 'O' })
  })
})
