import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/repeater/index'
import '../src/form/index'
import '../src/field/index'
import '../src/input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

afterEach(() => {
  document.body.innerHTML = ''
})

type Item = { id: string }
type Root = HTMLElement & { value: Item[]; createItem: () => Item }

const MEMBERS = `<hamur-repeater data-field="members" class="inner"><hamur-repeater-list><template>
  <hamur-repeater-item><input data-field="email" /></hamur-repeater-item>
</template></hamur-repeater-list></hamur-repeater>`

/** Rows of one Field in a Form, with `inside` after it. */
async function mount({ ids = ['a', 'b', 'c'], inside = '' } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = `<hamur-form><form>
    <hamur-repeater name="lines" class="outer"><hamur-repeater-list><template>
      <hamur-repeater-item>
        <hamur-field data-field="price">
          <hamur-input><input class="price" /></hamur-input>
          <hamur-field-error></hamur-field-error>
        </hamur-field>
        <input type="radio" value="goods" data-field="kind" />
        ${inside}
        <hamur-repeater-move-button to="next"><button>Down</button></hamur-repeater-move-button>
        <hamur-repeater-remove><button>Remove</button></hamur-repeater-remove>
      </hamur-repeater-item>
    </template></hamur-repeater-list>
    <hamur-repeater-add><button>Add</button></hamur-repeater-add>
    <hamur-repeater-undo><button>Undo</button></hamur-repeater-undo>
    </hamur-repeater>
  </form></hamur-form>`
  const root = container.querySelector('.outer') as Root
  root.createItem = () => ({ id: 'new' })
  root.value = ids.map((id) => ({ id }))
  await frame()
  const item = (id: string) =>
    [...root.querySelectorAll<HTMLElement & { value: Item }>('hamur-repeater-item')].find(
      (each) => each.value?.id === id,
    )!
  return {
    root,
    form: container.querySelector('form')!,
    formHost: container.querySelector('hamur-form') as HTMLElement & {
      errors: Record<string, string>
      submitAction: () => unknown
    },
    item,
    ids: () => root.value.map(({ id }) => id),
    price: (id: string) => item(id).querySelector<HTMLInputElement>('.price')!,
    error: (id: string) => item(id).querySelector('hamur-field-error')!.textContent!.trim(),
    press: async (part: string, id?: string) => {
      const scope = id === undefined ? root : item(id)
      const button = scope.querySelector<HTMLElement>(`hamur-repeater-${part} button`)!
      button.focus()
      button.click()
      await frame()
    },
  }
}

describe('Repeater from a <template>', () => {
  it('renders a row for each item and names its fields', async () => {
    const { form, price } = await mount()
    price('b').value = '2'
    expect([...new FormData(form)]).toEqual([
      ['lines.0.price', ''],
      ['lines.1.price', '2'],
      ['lines.2.price', ''],
    ])
  })

  it('adds a row and focuses its field', async () => {
    const { press, ids, price } = await mount()
    await press('add')
    expect(ids()).toEqual(['a', 'b', 'c', 'new'])
    expect(price('new').name).toBe('lines.3.price')
    expect(document.activeElement).toBe(price('new'))
  })

  it('takes a removed row out of the form and brings it back with what was typed', async () => {
    const { press, ids, price, item, form } = await mount()
    const field = price('b')
    field.value = 'typed'

    await press('remove', 'b')
    expect(ids()).toEqual(['a', 'c'])
    expect(item('b').hidden).toBe(true)
    expect([...new FormData(form).keys()]).toEqual(['lines.0.price', 'lines.1.price'])
    expect(document.activeElement).toBe(price('c'))

    await press('undo')
    expect(ids()).toEqual(['a', 'b', 'c'])
    expect(price('b')).toBe(field)
    expect(new FormData(form).get('lines.1.price')).toBe('typed')
    expect(document.activeElement).toBe(field)
  })

  it('does not submit the form from a button that leaves in its click', async () => {
    const { press, form, ids } = await mount()
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    form.addEventListener('submit', onSubmit)
    await press('remove', 'b')
    await press('undo')
    expect(ids()).toEqual(['a', 'b', 'c'])
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('keeps what was typed, the radio and the error with a row that moves', async () => {
    const { press, price, item, error, formHost } = await mount()
    price('a').value = 'first'
    item('a').querySelector<HTMLInputElement>('[type="radio"]')!.click()
    formHost.errors = { 'lines.0.price': 'Too high' }
    await frame()
    expect(error('a')).toBe('Too high')

    await press('move-button', 'a')

    expect(price('a').name).toBe('lines.1.price')
    expect(price('a').value).toBe('first')
    expect(item('a').querySelector<HTMLInputElement>('[type="radio"]')!.checked).toBe(true)
    expect(error('a')).toBe('Too high')
    expect(error('b')).toBe('')
  })

  it('gives an error of a pending submit to the row it sent', async () => {
    const { press, price, error, form, formHost } = await mount({ ids: ['a', 'b'] })
    let answer!: (result: unknown) => void
    formHost.submitAction = () =>
      new Promise((resolve) => {
        answer = resolve
      })
    await tick()
    form.requestSubmit()
    await tick()
    await press('move-button', 'a')
    answer({ errors: { 'lines.1.price': 'B' } })
    await frame()
    expect(price('b').name).toBe('lines.0.price')
    expect(error('b')).toBe('B')
    expect(error('a')).toBe('')
  })

  it('names the rows of a nested Repeater by the row around them', async () => {
    const { press, item } = await mount({ ids: ['a', 'b'], inside: MEMBERS })
    const inner = item('b').querySelector('.inner') as Root
    inner.value = [{ id: 'b1' }, { id: 'b2' }]
    await frame()
    const names = () =>
      [...inner.querySelectorAll<HTMLInputElement>('[data-field="email"]')].map(({ name }) => name)
    expect(names()).toEqual(['lines.1.members.0.email', 'lines.1.members.1.email'])
    await press('remove', 'a')
    await frame()
    expect(names()).toEqual(['lines.0.members.0.email', 'lines.0.members.1.email'])
  })
})
