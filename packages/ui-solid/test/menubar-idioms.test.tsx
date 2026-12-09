import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Menu } from '../src/menu'
import { Menubar, useMenubarContext } from '../src/menubar'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const until = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Menus(props: { count?: number; disabledSecond?: boolean }) {
  const names = ['file', 'edit', 'view'].slice(0, props.count ?? 3)
  return (
    <>
      {names.map((name, index) => (
        <Menu.Root>
          <Menu.Trigger
            data-testid={`${name}-trigger`}
            disabled={props.disabledSecond && index === 1}
          >
            {name}
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid={`${name}-menu`}>
                <Menu.Item>One</Menu.Item>
                <Menu.Item>Two</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))}
    </>
  )
}

function Reader() {
  const context = useMenubarContext()
  return (
    <span data-testid="reader">
      {`${context.modal}-${context.orientation}-${context.hasSubmenuOpen}`}
    </span>
  )
}

describe('Menubar idioms', () => {
  it('renders the root with state attributes, render, ref, className and style', async () => {
    let ref: HTMLElement | null = null
    render(() => (
      <Menubar
        data-testid="bar"
        orientation="vertical"
        modal={false}
        ref={(element) => (ref = element)}
        className={(state) => `m-${state.orientation}-${state.modal}-${state.hasSubmenuOpen}`}
        style={(state) => ({ '--o': state.orientation })}
        render={(props) => <section {...props} />}
      >
        <Menus count={2} />
      </Menubar>
    ))
    await settle()
    const bar = byId('bar')!
    expect(bar.tagName).toBe('SECTION')
    expect(ref).toBe(bar)
    expect(bar.getAttribute('role')).toBe('menubar')
    expect(bar.getAttribute('aria-orientation')).toBe('vertical')
    expect(bar.getAttribute('data-orientation')).toBe('vertical')
    expect(bar.hasAttribute('data-modal')).toBe(false)
    expect(bar.className).toBe('m-vertical-false-false')
    expect(bar.style.getPropertyValue('--o')).toBe('vertical')
  })

  it('marks a modal menubar and takes the author id', async () => {
    render(() => (
      <Menubar data-testid="bar" id="my-bar">
        <Menus count={1} />
      </Menubar>
    ))
    await settle()
    expect(byId('bar')!.hasAttribute('data-modal')).toBe(true)
    expect(byId('bar')!.id).toBe('my-bar')
  })

  it('generates an id when none is given', async () => {
    render(() => (
      <Menubar data-testid="bar">
        <Menus count={1} />
      </Menubar>
    ))
    await settle()
    expect(byId('bar')!.id).not.toBe('')
  })

  it('moves focus along the bar, loops, and honours Home and End', async () => {
    render(() => (
      <Menubar data-testid="bar">
        <Menus />
      </Menubar>
    ))
    await settle()
    const [file, edit, view] = ['file', 'edit', 'view'].map((n) => byId(`${n}-trigger`)!)
    file.focus()
    await key(file, 'ArrowRight')
    expect(document.activeElement).toBe(edit)
    await key(edit, 'End')
    expect(document.activeElement).toBe(view)
    await key(view, 'ArrowRight')
    expect(document.activeElement).toBe(file)
    await key(file, 'ArrowLeft')
    expect(document.activeElement).toBe(view)
    await key(view, 'Home')
    expect(document.activeElement).toBe(file)
    await key(file, 'ArrowDown')
    expect(document.activeElement).toBe(file)
  })

  it('does not loop with loopFocus false', async () => {
    render(() => (
      <Menubar loopFocus={false}>
        <Menus count={2} />
      </Menubar>
    ))
    await settle()
    const file = byId('file-trigger')!
    const edit = byId('edit-trigger')!
    edit.focus()
    await key(edit, 'ArrowRight')
    expect(document.activeElement).toBe(edit)
    file.focus()
    await key(file, 'ArrowLeft')
    expect(document.activeElement).toBe(file)
  })

  it('uses the vertical arrows in a vertical menubar', async () => {
    render(() => (
      <Menubar orientation="vertical">
        <Menus count={2} />
      </Menubar>
    ))
    await settle()
    const file = byId('file-trigger')!
    file.focus()
    await key(file, 'ArrowDown')
    expect(document.activeElement).toBe(byId('edit-trigger'))
  })

  it('reverses the arrows in rtl', async () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <Menubar>
          <Menus count={2} />
        </Menubar>
      </DirectionProvider>
    ))
    await settle()
    const file = byId('file-trigger')!
    file.focus()
    await key(file, 'ArrowLeft')
    expect(document.activeElement).toBe(byId('edit-trigger'))
  })

  it('disables every trigger with disabled, reactively', async () => {
    const [disabled, setDisabled] = createSignal(true)
    render(() => (
      <Menubar disabled={disabled()}>
        <Menus count={2} />
      </Menubar>
    ))
    await settle()
    expect(byId('file-trigger')!.hasAttribute('disabled')).toBe(true)
    expect(byId('edit-trigger')!.hasAttribute('disabled')).toBe(true)
    setDisabled(false)
    await settle()
    expect(byId('file-trigger')!.hasAttribute('disabled')).toBe(false)
  })

  it('skips a disabled trigger', async () => {
    render(() => (
      <Menubar>
        <Menus disabledSecond />
      </Menubar>
    ))
    await settle()
    const file = byId('file-trigger')!
    file.focus()
    await key(file, 'ArrowRight')
    expect(document.activeElement).toBe(byId('view-trigger'))
  })

  it('opens a menu on ArrowDown from its trigger and marks the bar', async () => {
    render(() => (
      <Menubar data-testid="bar">
        <Menus />
      </Menubar>
    ))
    await settle()
    const file = byId('file-trigger')!
    file.focus()
    await key(file, 'ArrowDown')
    await until(() => byId('file-menu') != null)
    expect(byId('file-menu')).not.toBe(null)
    await until(() => byId('bar')!.hasAttribute('data-has-submenu-open'))
    expect(byId('bar')!.hasAttribute('data-has-submenu-open')).toBe(true)
  })

  it('keeps one tab stop that follows focus', async () => {
    render(() => (
      <Menubar>
        <Menus />
      </Menubar>
    ))
    await settle()
    const [file, edit, view] = ['file', 'edit', 'view'].map((n) => byId(`${n}-trigger`)!)
    expect([file.tabIndex, edit.tabIndex, view.tabIndex]).toEqual([0, -1, -1])
    view.focus()
    await settle()
    expect([file.tabIndex, edit.tabIndex, view.tabIndex]).toEqual([-1, -1, 0])
  })

  it('chains the author keydown handler on the root', async () => {
    const onKeyDown = vi.fn()
    render(() => (
      <Menubar onKeyDown={onKeyDown}>
        <Menus count={2} />
      </Menubar>
    ))
    await settle()
    const file = byId('file-trigger')!
    file.focus()
    await key(file, 'ArrowRight')
    expect(onKeyDown).toHaveBeenCalled()
    expect(document.activeElement).toBe(byId('edit-trigger'))
  })

  it('shares reactive state with useMenubarContext', async () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
    render(() => (
      <Menubar orientation={orientation()}>
        <Reader />
        <Menus count={1} />
      </Menubar>
    ))
    await settle()
    expect(byId('reader')!.textContent).toBe('true-horizontal-false')
    setOrientation('vertical')
    await settle()
    expect(byId('reader')!.textContent).toBe('true-vertical-false')
    byId('file-trigger')!.click()
    await until(() => byId('reader')!.textContent === 'true-vertical-true')
    expect(byId('reader')!.textContent).toBe('true-vertical-true')
  })

  it('updates its attributes when the options change', async () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
    const [modal, setModal] = createSignal(true)
    render(() => (
      <Menubar data-testid="bar" orientation={orientation()} modal={modal()}>
        <Menus count={1} />
      </Menubar>
    ))
    await settle()
    setOrientation('vertical')
    setModal(false)
    await settle()
    expect(byId('bar')!.getAttribute('aria-orientation')).toBe('vertical')
    expect(byId('bar')!.hasAttribute('data-modal')).toBe(false)
  })

  it('focuses a hovered trigger while a menu is open', async () => {
    render(() => (
      <Menubar>
        <Menus count={2} />
      </Menubar>
    ))
    await settle()
    byId('file-trigger')!.click()
    await until(() => byId('file-menu') != null)
    byId('edit-trigger')!.dispatchEvent(
      new MouseEvent('mousemove', { bubbles: true, cancelable: true }),
    )
    await until(() => document.activeElement === byId('edit-trigger'))
    expect(document.activeElement).toBe(byId('edit-trigger'))
  })
})
