import { afterEach, expect, it } from 'vitest'
import '../src/floating-panel/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 50))

afterEach(() => {
  document.body.innerHTML = ''
})

it('takes the position of a resize handle from its attribute', async () => {
  const errors: string[] = []
  const onError = (event: ErrorEvent) => errors.push(event.message)
  window.addEventListener('error', onError)
  const container = document.createElement('div')
  container.innerHTML = `<hamur-floating-panel default-open>
    <hamur-floating-panel-portal>
      <hamur-floating-panel-popup>
        <hamur-floating-panel-resize-handle position="bottom-right"></hamur-floating-panel-resize-handle>
      </hamur-floating-panel-popup>
    </hamur-floating-panel-portal>
  </hamur-floating-panel>`
  document.body.append(container)
  await tick()
  window.removeEventListener('error', onError)
  const handle = document.querySelector('hamur-floating-panel-resize-handle')!
  expect(handle.getAttribute('data-position')).toBe('bottom-right')
  expect(errors).toEqual([])
})
