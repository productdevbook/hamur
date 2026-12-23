import { afterEach, describe, expect, it } from 'vitest'
import '../src/alphabet-index/index'

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function mount(listAttributes = '') {
  document.body.innerHTML =
    '<hamur-alphabet-index><hamur-alphabet-index-section value="A">Ada</hamur-alphabet-index-section>' +
    `<hamur-alphabet-index-list${listAttributes}><hamur-alphabet-index-item value="A"><button>A</button>` +
    '</hamur-alphabet-index-item></hamur-alphabet-index-list></hamur-alphabet-index>'
  const root = document.querySelector('hamur-alphabet-index') as HTMLElement & { labels: object }
  return { root, list: document.querySelector('hamur-alphabet-index-list')! }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('<hamur-alphabet-index>', () => {
  it('names the List again when `labels` is set after it was upgraded', async () => {
    const { root, list } = mount()
    await settle()
    expect(list.getAttribute('aria-label')).toBe('Alphabetical index')
    root.labels = { list: 'Contacts' }
    await settle()
    expect(list.getAttribute('aria-label')).toBe('Contacts')
  })

  it("keeps the author's name of the List", async () => {
    const { root, list } = mount(' aria-label="Own"')
    root.labels = { list: 'Contacts' }
    await settle()
    expect(list.getAttribute('aria-label')).toBe('Own')
  })
})
