import { afterEach, describe, expect, it } from 'vitest'
import '../src/toast/index'

const tick = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms))

afterEach(() => {
  document.body.innerHTML = ''
})

const page = `
  <hamur-toast timeout="0">
    <hamur-toast-portal>
      <hamur-toast-viewport>
        <template>
          <hamur-toast-toast class="toast">
            <hamur-toast-content>
              <hamur-toast-title></hamur-toast-title>
              <hamur-toast-description></hamur-toast-description>
              <hamur-toast-action><button type="button"></button></hamur-toast-action>
            </hamur-toast-content>
          </hamur-toast-toast>
        </template>
      </hamur-toast-viewport>
    </hamur-toast-portal>
  </hamur-toast>`

async function mount() {
  const container = document.createElement('div')
  container.innerHTML = page
  document.body.append(container)
  await tick()
  const provider = container.querySelector('hamur-toast') as HTMLElement & {
    manager: { add(options: object): string; close(id?: string): void }
    toasts: unknown[]
  }
  const viewport = document.querySelector('hamur-toast-viewport') as HTMLElement
  const roots = () => [...viewport.querySelectorAll<HTMLElement>('hamur-toast-toast')]
  return { provider, viewport, roots }
}

describe('Toast', () => {
  it('shows each toast as the content of the viewport template, newest first, between the guards', async () => {
    const { provider, viewport, roots } = await mount()
    provider.manager.add({ title: 'One', description: 'First' })
    await tick()
    provider.manager.add({ title: 'Two', description: 'Second' })
    await tick()

    expect(roots().map((root) => root.querySelector('hamur-toast-title')!.textContent)).toEqual([
      'Two',
      'One',
    ])
    expect(roots()[0]).toHaveAttribute('role', 'dialog')
    expect(viewport.firstElementChild!.localName).toBe('hamur-toast-guard')
    expect(viewport.lastElementChild!.localName).toBe('hamur-toast-guard')
  })

  it('names the root by its title and description, and the action by its props', async () => {
    const { provider, roots } = await mount()
    let pressed = 0
    provider.manager.add({
      title: 'Saved',
      description: 'Draft',
      actionProps: { children: 'Undo', onClick: () => (pressed += 1) },
    })
    await tick()

    const [root] = roots()
    const title = root.querySelector('hamur-toast-title')!
    expect(root).toHaveAttribute('aria-labelledby', title.id)
    const button = root.querySelector('button')!
    expect(button).toHaveTextContent('Undo')
    button.click()
    expect(pressed).toBe(1)
  })

  it('hides a title with no text and removes the toast the manager closes', async () => {
    const { provider, roots } = await mount()
    const id = provider.manager.add({ description: 'Only a description' })
    await tick()

    expect(roots()[0].querySelector('hamur-toast-title')).toHaveAttribute('hidden')
    provider.manager.close(id)
    await tick(200)
    expect(roots()).toHaveLength(0)
  })

  it('dispatches toastschange with the list after each change', async () => {
    const { provider } = await mount()
    const lengths: number[] = []
    provider.addEventListener('toastschange', (event) =>
      lengths.push((event as CustomEvent).detail.value.length),
    )
    provider.manager.add({ title: 'One' })
    await tick()

    expect(lengths.at(-1)).toBe(1)
    expect(provider.toasts).toHaveLength(1)
  })

  it('places the toasts the page appends between the guards, in the order of the list', async () => {
    const container = document.createElement('div')
    container.innerHTML = page.replace(/<template>[\s\S]*<\/template>/, '')
    document.body.append(container)
    await tick()
    const provider = container.querySelector('hamur-toast') as HTMLElement & {
      manager: { add(options: object): string }
      toasts: Array<{ id: string; title: string }>
    }
    const viewport = document.querySelector('hamur-toast-viewport') as HTMLElement
    const made = new Map<string, HTMLElement>()
    provider.addEventListener('toastschange', () => {
      for (const toast of provider.toasts) {
        const root = made.get(toast.id) ?? document.createElement('hamur-toast-toast')
        ;(root as HTMLElement & { toast: unknown }).toast = toast
        if (!made.has(toast.id)) {
          root.append(document.createElement('hamur-toast-title'))
          // As a framework's list does: before the toast that follows it in the list, else last.
          const index = provider.toasts.indexOf(toast)
          const after = provider.toasts.slice(index + 1).find((next) => made.has(next.id))
          viewport.insertBefore(root, after ? made.get(after.id)! : null)
          made.set(toast.id, root)
        }
      }
    })
    provider.manager.add({ title: 'One' })
    await tick()
    provider.manager.add({ title: 'Two' })
    await tick()

    expect([...viewport.children].map((child) => child.localName)).toEqual([
      'hamur-toast-guard',
      'hamur-toast-toast',
      'hamur-toast-toast',
      'hamur-toast-guard',
    ])
    expect(
      [...viewport.querySelectorAll('hamur-toast-title')].map((title) => title.textContent),
    ).toEqual(['Two', 'One'])
  })
})
