import { afterEach, expect, it } from 'vitest'
import '../src/zoomable-view'

afterEach(() => {
  document.body.replaceChildren()
})

const zoomOf = (element: HTMLElement) => element.style.getPropertyValue('--zoomable-view-zoom')
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function mount(inner: string) {
  document.body.innerHTML = `<hamur-zoomable-view zoom="2">
    <hamur-zoomable-view-viewport>
      <hamur-zoomable-view-content>${inner}</hamur-zoomable-view-content>
    </hamur-zoomable-view-viewport>
  </hamur-zoomable-view>`
  return document.querySelector<HTMLElement>('hamur-zoomable-view-content')!
}

it('zooms a content that holds nothing, as one drawn by CSS', async () => {
  const content = mount('')
  await tick()
  expect(zoomOf(content)).toBe('2')
})

it('zooms the image itself while it is all the content holds', async () => {
  const content = mount('')
  await tick()
  const image = document.createElement('img')
  image.alt = 'A map'
  content.append(image)
  await tick()
  expect(zoomOf(image)).toBe('2')
  expect(content.style.display).toBe('contents')

  content.append('', document.createElement('span'))
  await tick()
  expect(content.style.display).toBe('')
  document.querySelector<HTMLElement & { zoom: number }>('hamur-zoomable-view')!.zoom = 3
  await tick()
  expect(zoomOf(content)).toBe('3')
})
