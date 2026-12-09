import { createSignal, flush } from 'solid-js'
import { Portal } from '@solidjs/web'
import { render } from '@solidjs/testing-library'

// BN-195 question 7: Portal mounts, markers and event paths.

describe('Portal', () => {
  const nodes = (parent: ParentNode) =>
    Array.from(parent.childNodes).map((node) =>
      node.nodeType === Node.TEXT_NODE
        ? `text ${JSON.stringify(node.nodeValue)}`
        : node.nodeType === Node.COMMENT_NODE
          ? `comment ${JSON.stringify(node.nodeValue)}`
          : (node as Element).outerHTML,
    )

  it('mounts into a ShadowRoot', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })

    const view = render(() => (
      <Portal mount={shadow as unknown as Element}>
        <button id="in-shadow" />
      </Portal>
    ))

    expect(shadow.querySelector('#in-shadow')).not.toBeNull()
    expect(document.getElementById('in-shadow')).toBeNull()
    view.unmount()
    expect(shadow.childNodes).toHaveLength(0)
    host.remove()
  })

  it('mounts into an element that a ref sets after the portal was created', () => {
    const [container, setContainer] = createSignal<HTMLElement>()
    const view = render(() => (
      <div>
        <Portal mount={container()}>
          <button id="late" />
        </Portal>
        <section ref={setContainer} id="late-container" />
      </div>
    ))
    flush()

    expect(view.container.querySelector('#late-container > #late')).not.toBeNull()
    expect(document.body.querySelectorAll('#late')).toHaveLength(1)
  })

  it('moves the content when mount changes', () => {
    const first = document.createElement('section')
    const second = document.createElement('section')
    document.body.append(first, second)
    const [mount, setMount] = createSignal(first)
    render(() => (
      <Portal mount={mount()}>
        <button id="moving" />
      </Portal>
    ))
    expect(first.querySelector('#moving')).not.toBeNull()

    setMount(second)
    flush()

    expect(first.querySelector('#moving')).toBeNull()
    expect(second.querySelector('#moving')).not.toBeNull()
    first.remove()
    second.remove()
  })

  it('leaves one empty text node where it is written, and wraps its content in two in the mount', () => {
    const mount = document.createElement('section')
    document.body.appendChild(mount)

    const view = render(() => (
      <div id="logical">
        <span />
        <Portal mount={mount}>
          <button id="content" />
          <b />
        </Portal>
        <span />
      </div>
    ))

    expect(nodes(view.container.querySelector('#logical')!)).toEqual([
      '<span></span>',
      'text ""',
      '<span></span>',
    ])
    expect(nodes(mount)).toEqual([
      'text ""',
      '<button id="content"></button>',
      '<b></b>',
      'text ""',
    ])
    mount.remove()
  })

  it('mounts into document.body without a mount, and removes its content with the root', () => {
    const view = render(() => (
      <Portal>
        <button id="default-mount" />
      </Portal>
    ))
    expect(document.body.querySelector(':scope > #default-mount')).not.toBeNull()

    view.unmount()

    expect(document.getElementById('default-mount')).toBeNull()
  })

  describe('events', () => {
    const clicks = (log: string[], name: string) => () => {
      log.push(name)
    }

    it.each([
      { name: 'document.body', mount: () => undefined },
      {
        name: 'an element outside the root',
        mount: () => {
          const element = document.createElement('section')
          document.body.appendChild(element)
          return element
        },
      },
      {
        name: 'a ShadowRoot',
        mount: () => {
          const host = document.createElement('div')
          document.body.appendChild(host)
          return host.attachShadow({ mode: 'open' }) as unknown as Element
        },
      },
    ])('reaches the logical parent’s delegated handler from $name', ({ mount }) => {
      const log: string[] = []
      const target = mount()
      const view = render(() => (
        <div onClick={clicks(log, 'logical parent')}>
          <Portal mount={target}>
            <button id="portal-button" onClick={clicks(log, 'portal button')} />
          </Portal>
        </div>
      ))
      const root = (target ?? document.body) as ParentNode
      const button = root.querySelector('#portal-button')!

      button.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

      expect(log).toEqual(['portal button', 'logical parent'])
      view.unmount()
    })

    it('does not reach a delegated handler of another root that contains the mount in the DOM', () => {
      const log: string[] = []
      const outer = render(() => (
        <div onClick={clicks(log, 'DOM ancestor of the mount')}>
          <section id="mount-in-other-root" />
        </div>
      ))
      const mount = outer.container.querySelector('#mount-in-other-root') as HTMLElement
      const inner = render(() => (
        <div onClick={clicks(log, 'logical parent')}>
          <Portal mount={mount}>
            <button id="cross-root" />
          </Portal>
        </div>
      ))

      document.getElementById('cross-root')!.click()

      // The path is the logical one (as React's), not the DOM ancestry.
      expect(log).toEqual(['logical parent'])
      inner.unmount()
    })
  })
})
