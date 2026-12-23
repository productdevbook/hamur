import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))
const part = (name: string) => document.querySelector<HTMLElement>(`hamur-${name}`)!

// A page that imports Search Field first: its Input upgrades before the Search around it.
describe('SearchHighlight on a page whose Search Field is defined first', () => {
  let disabledBefore: boolean
  let namesBefore: string[]
  const names = () => [...new FormData(document.querySelector('form')!).keys()]
  const disableField = async (disabled: boolean) => {
    ;(part('field') as HTMLElement & { disabled: boolean }).disabled = disabled
    await tick(20)
  }
  beforeAll(async () => {
    document.body.innerHTML = `<hamur-form><form>
      <hamur-field name="city">
      <hamur-search-highlight>
        <hamur-search-highlight-search>
          <hamur-search-field-input><input aria-label="Find"></hamur-search-field-input>
          <hamur-search-field-clear><button type="button">×</button></hamur-search-field-clear>
        </hamur-search-highlight-search>
        <hamur-search-highlight-count></hamur-search-highlight-count>
        <hamur-search-highlight-content><p>cat</p><p>cat</p></hamur-search-highlight-content>
      </hamur-search-highlight>
      </hamur-field>
    </form></hamur-form>`
    await import('../src/form/index')
    await import('../src/field/index')
    await import('../src/search-field/index')
    await tick(20)
    namesBefore = names()
    await disableField(true)
    disabledBefore = document.querySelector('input')!.hasAttribute('disabled')
    await import('../src/search-highlight/index')
    await tick(20)
  })
  afterAll(() => {
    document.body.innerHTML = ''
  })

  it('is not tied to the Field around it', () => {
    expect(disabledBefore).toBe(true)
    expect(document.querySelector('input')!.hasAttribute('disabled')).toBe(false)
  })

  it('gives the Form no value', async () => {
    expect(namesBefore).toEqual(['city'])
    await disableField(false)
    expect(names()).toEqual([])
  })

  it('searches what is typed, and the Clear empties it', async () => {
    const input = document.querySelector('input')!
    input.value = 'cat'
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await expect.poll(() => part('search-highlight-count').textContent).toBe('1/2')

    document.querySelector('button')!.click()

    await expect.poll(() => part('search-highlight-count').textContent).toBe('')
    expect(input.value).toBe('')
  })
})
