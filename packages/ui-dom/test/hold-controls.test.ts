// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { holdControls } from '../src/hold-controls'

const setup = () => {
  document.body.innerHTML =
    '<form><div><input id="text"><input id="off" disabled><select id="select"></select><button id="button"></button></div></form>'
  const get = (id: string) => document.getElementById(id) as HTMLInputElement
  return { element: document.querySelector('div')!, get }
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('holdControls', () => {
  it('disables the controls but no button, and enables only those again', () => {
    const { element, get } = setup()
    const release = holdControls(element)
    expect(get('text').disabled).toBe(true)
    expect(get('select').disabled).toBe(true)
    expect(get('button').disabled).toBe(false)
    release()
    expect(get('text').disabled).toBe(false)
    expect(get('select').disabled).toBe(false)
    expect(get('off').disabled).toBe(true)
  })

  it('disables a control that is added later', async () => {
    const { element, get } = setup()
    const release = holdControls(element)
    element.insertAdjacentHTML('beforeend', '<p><textarea id="late"></textarea></p>')
    expect(get('late').disabled).toBe(false)
    await tick()
    expect(get('late').disabled).toBe(true)
    release()
    expect(get('late').disabled).toBe(false)
  })

  it('keeps the choice of the app that writes `disabled` meanwhile', async () => {
    const { element, get } = setup()
    const release = holdControls(element)
    get('text').disabled = true
    get('off').disabled = false
    await tick()
    expect(get('off').disabled).toBe(true)
    release()
    expect(get('text').disabled).toBe(true)
    expect(get('off').disabled).toBe(false)
  })

  it('enables nothing with `restore` false', () => {
    const { element, get } = setup()
    holdControls(element)(false)
    expect(get('text').disabled).toBe(true)
  })
})
