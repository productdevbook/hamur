import { afterEach, describe, expect, it } from 'vitest'
import '../src/input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

it('keeps the default value written on an input the server rendered', async () => {
  document.body.innerHTML = '<hamur-input><input data-slot="input" value="given" /></hamur-input>'
  await tick()
  const input = document.querySelector('input')!
  expect(input.value).toBe('given')
  expect(input.defaultValue).toBe('given')
})

describe('Input moved in the document', () => {
  it('keeps an uncontrolled value its input was given, and one typed into it', async () => {
    const root = document.createElement('hamur-input')
    const input = document.createElement('input')
    input.value = 'given'
    root.append(input)
    document.body.append(root)
    await tick()
    document.body.replaceChildren(document.createElement('p'), root)
    await tick()
    expect(input.value).toBe('given')
    input.value = 'typed'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    document.body.prepend(root)
    await tick()
    expect(input.value).toBe('typed')
  })
})
