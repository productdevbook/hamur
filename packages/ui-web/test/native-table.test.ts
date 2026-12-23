import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/data-table/index'
import '../src/treegrid/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.replaceChildren()
})

describe.each(['data-table', 'treegrid'])('%s native row bindings', (name) => {
  function fixture() {
    const template = document.createElement('template')
    template.innerHTML = `<hamur-${name}><table aria-label="People">
      <tbody data-slot="${name}-body"><tr data-slot="${name}-row" value="ada">
        <th data-slot="${name}-row-header">Ada</th>
      </tr></tbody></table></hamur-${name}>`
    const host = template.content.firstElementChild!
    const row = host.querySelector('tr')!
    const action = vi.fn()
    Object.assign(row, { onAction: action })
    return { host, row, action }
  }

  it('restores a plain onAction when the host disconnects in the same task as a write', async () => {
    const { host, row, action } = fixture()
    document.body.append(host)
    await tick()
    expect(Object.getOwnPropertyDescriptor(row, 'onAction')?.set).toBeTypeOf('function')
    expect(Reflect.get(row, 'onAction')).toBe(action)
    const replacement = vi.fn()
    Object.assign(row, { onAction: replacement })
    host.remove()
    await tick()
    expect(Object.getOwnPropertyDescriptor(row, 'onAction')?.value).toBe(replacement)

    document.body.append(host)
    await tick()
    expect(Object.getOwnPropertyDescriptor(row, 'onAction')?.set).toBeTypeOf('function')
    expect(Reflect.get(row, 'onAction')).toBe(replacement)
    row.remove()
    await tick()
    expect(Object.getOwnPropertyDescriptor(row, 'onAction')?.value).toBe(replacement)
  })
})
