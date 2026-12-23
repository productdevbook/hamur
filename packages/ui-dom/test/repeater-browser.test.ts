import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { loadRepeater, renderRepeater } from './repeater-fixture'

describe.skipIf(typeof document === 'undefined')('Repeater in a browser', () => {
  let loaded: Awaited<ReturnType<typeof loadRepeater>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    loaded = await loadRepeater(await loadKernel())
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })
  const render = (options: Record<string, unknown> = {}) => {
    const rendered = renderRepeater(loaded, {
      options: {
        defaultValue: ['a', 'b', 'c'],
        name: 'lines',
        createItem: () => 'new',
        ...options,
      },
    })
    unmounts.push(rendered.unmount)
    return rendered
  }
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

  it('unchecks a radio when another row takes its name, which the rows must survive', () => {
    document.body.innerHTML =
      '<form><input type="radio" name="0" checked><input type="radio" name="1" checked></form>'
    const [first, second] = Array.from(document.querySelectorAll('input'))
    second.name = '0'
    first.name = '1'
    expect([first.checked, second.checked].filter(Boolean)).toHaveLength(1)
  })

  it.each([
    { name: 'a move', act: (r: ReturnType<typeof render>) => r.row('a').next.click() },
    {
      name: 'a value from outside',
      options: { value: ['a', 'b', 'c'] },
      act: (r: ReturnType<typeof render>) => r.update({ value: ['c', 'b', 'a'] }),
    },
    { name: 'a removal', act: (r: ReturnType<typeof render>) => r.row('b').remove.click() },
    {
      name: 'an undo',
      act: (r: ReturnType<typeof render>) => {
        r.row('a').remove.click()
        r.undo!.click()
      },
    },
  ])('keeps the choice of every row through $name', async ({ act, options }) => {
    const rendered = render(options)
    const [a, b, c] = ['a', 'b', 'c'].map((key) => rendered.row(key))
    a.yes.click()
    b.no.click()
    c.yes.click()
    act(rendered)
    await frame()
    expect([a.yes.checked, a.no.checked]).toEqual([true, false])
    expect([b.yes.checked, b.no.checked]).toEqual([false, true])
    expect([c.yes.checked, c.no.checked]).toEqual([true, false])
  })

  it('leaves the choices a reset cleared', async () => {
    const { row, form, update } = render({ value: ['a', 'b', 'c'] })
    row('a').yes.click()
    await frame()
    expect(row('a').yes.checked).toBe(true)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve))
    update({ value: ['b', 'a', 'c'] })
    await frame()
    expect(row('a').yes.name).toBe('lines.1.choice')
    expect(row('a').yes.checked).toBe(false)
  })

  it('takes a removed row out of the form and gives it back as it was', async () => {
    const { row, undo, form, entries } = render()
    const b = row('b')
    b.no.click()
    b.text.value = ''
    expect(form.checkValidity()).toBe(false)
    b.remove.focus()
    b.remove.click()
    await frame()
    expect(b.item.checkVisibility()).toBe(false)
    expect(document.activeElement).toBe(row('c').text)
    expect(form.checkValidity()).toBe(true)
    expect(entries()).toEqual([
      ['lines.0.text', 'text a'],
      ['lines.1.text', 'text c'],
    ])
    b.text.value = 'typed'
    undo!.focus()
    undo!.click()
    await frame()
    expect(document.activeElement).toBe(b.text)
    expect(entries()).toEqual([
      ['lines.0.text', 'text a'],
      ['lines.1.text', 'typed'],
      ['lines.1.choice', 'no'],
      ['lines.2.text', 'text c'],
    ])
  })

  it('gives the focus back to a field whose row was moved from outside', async () => {
    const { row, update } = render({ value: ['a', 'b', 'c'] })
    row('c').text.focus()
    update({ value: ['c', 'a', 'b'] })
    await frame()
    expect(document.activeElement).toBe(row('c').text)
  })
})
