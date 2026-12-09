import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { ImageCropper } from '../src/image-cropper'
import type { ImageCropperRootActions } from '../src/image-cropper'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)
const SOURCE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"/>',
)}`

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})
afterEach(() => {
  vi.restoreAllMocks()
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const hidden = (container: Element) =>
  container.querySelector<HTMLInputElement>('input[type="hidden"]')!
const crop = (container: Element) => JSON.parse(hidden(container).value)

/** jsdom lays nothing out: every element is 400 by 300 and every image a loaded 1,200 by 800. */
const layout = () => {
  if (isBrowser) {
    return
  }
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(1200)
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(800)
}
const ready = async (container: Element) => {
  await vi.waitFor(
    async () => {
      await settle()
      expect(q(container, 'area')).not.toBeNull()
    },
    { timeout: 4000 },
  )
}
const key = async (element: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props
function cropper(rootProps: Props = {}, extra?: () => unknown) {
  return (
    <ImageCropper.Root data-testid="root" {...resolve(rootProps)}>
      <ImageCropper.Viewport data-testid="viewport" style={{ width: '400px', height: '300px' }}>
        <ImageCropper.Image data-testid="image" alt="A photo" src={SOURCE} />
        <ImageCropper.Area data-testid="area">
          <ImageCropper.Grid data-testid="grid" />
          <ImageCropper.Handle data-testid="top" position="top" />
          <ImageCropper.Handle data-testid="right" position="right" />
          <ImageCropper.Handle data-testid="corner" position="bottom-right" />
        </ImageCropper.Area>
      </ImageCropper.Viewport>
      <ImageCropper.Status data-testid="status" />
      {extra?.() as never}
    </ImageCropper.Root>
  )
}

describe('ImageCropper idioms', () => {
  it('renders the root as a named group with the hidden input after it, and no area before the image is measured', async () => {
    const { container } = render(() => cropper())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Image cropper')
    const input = hidden(container)
    expect(root.nextElementSibling).toBe(input)
    expect(q(container, 'viewport').tagName).toBe('DIV')
    const image = q(container, 'image')
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('draggable')).toBe('false')
    expect(image.getAttribute('alt')).toBe('A photo')
    expect(image.getAttribute('src')).toBe(SOURCE)
    const status = q(container, 'status')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    if (!isBrowser) {
      expect(q(container, 'area')).toBeNull()
      expect(input.value).toBe('')
    }
  })

  it('makes the automatic crop once measured and reports it with the reason initial', async () => {
    layout()
    const onValueChange = vi.fn()
    const { container } = render(() => cropper({ onValueChange, name: 'crop' }))
    await ready(container)
    const root = q(container, 'root')
    expect(root.hasAttribute('data-ready')).toBe(true)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![1].reason).toBe('initial')
    expect(hidden(container).name).toBe('crop')
    expect(crop(container)).toMatchObject(onValueChange.mock.lastCall![0])
    const area = q(container, 'area')
    expect(area.getAttribute('role')).toBe('slider')
    expect(area.getAttribute('aria-roledescription')).toBe('crop area')
    const instructions = area.lastElementChild as HTMLElement
    expect(instructions.tagName).toBe('SPAN')
    expect(instructions.textContent).toContain('Arrow keys move the crop')
    expect(area.getAttribute('aria-describedby')).toBe(instructions.id)
    expect(q(container, 'grid').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'grid').getAttribute('data-rows')).toBe('3')
    expect(q(container, 'top').hasAttribute('role')).toBe(false)
    expect(q(container, 'top').hasAttribute('tabindex')).toBe(false)
    expect(q(container, 'top').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'corner').hasAttribute('tabindex')).toBe(false)
    expect(q(container, 'corner').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'corner').hasAttribute('data-corner')).toBe(true)
  })

  it('moves the crop with the keys on the area and handles no key on an edge handle', async () => {
    layout()
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = render(() => cropper({ onValueChange, onValueCommitted }))
    await ready(container)
    const before = crop(container)
    await key(q(container, 'area'), 'ArrowRight')
    expect(onValueChange.mock.lastCall![1].reason).toBe('keyboard')
    expect(crop(container).x).toBeGreaterThan(before.x)
    expect(q(container, 'area').hasAttribute('data-focus-visible')).toBe(true)
    expect(onValueCommitted).toHaveBeenCalled()
    const moved = crop(container)
    await key(q(container, 'right'), 'ArrowRight')
    expect(crop(container)).toEqual(moved)
  })

  it('follows a controlled value and starts from defaultValue', async () => {
    layout()
    const [value, setValue] = createSignal({ x: 100, y: 100, width: 400, height: 300 })
    const { container } = render(() => cropper(() => ({ value: value() })))
    await ready(container)
    expect(crop(container)).toMatchObject({ x: 100, y: 100, width: 400, height: 300 })
    setValue({ x: 200, y: 50, width: 300, height: 200 })
    await settle()
    expect(crop(container)).toMatchObject({ x: 200, y: 50, width: 300, height: 200 })
    const uncontrolled = render(() =>
      cropper({ defaultValue: { x: 10, y: 20, width: 100, height: 80 } }),
    )
    await ready(uncontrolled.container)
    expect(crop(uncontrolled.container)).toMatchObject({ x: 10, y: 20, width: 100, height: 80 })
  })

  it('gives actionsRef the actions', async () => {
    layout()
    const actionsRef: { current: ImageCropperRootActions | null } = { current: null }
    const { container, unmount } = render(() => cropper({ actionsRef }))
    await ready(container)
    const actions = actionsRef.current!
    expect(Object.keys(actions)).toHaveLength(5)
    expect(Object.keys(actions)).toEqual(
      expect.arrayContaining(['getDetails', 'reset', 'setValue', 'toBlob', 'toCanvas']),
    )
    const { x, y, width, height } = crop(container)
    expect(actions.getDetails()?.crop).toMatchObject({ x, y, width, height })
    unmount()
  })

  it('disables the cropper: the state on the parts, the input and the handles', async () => {
    layout()
    const [disabled, setDisabled] = createSignal(true)
    const { container } = render(() => cropper(() => ({ disabled: disabled() })))
    await ready(container)
    for (const id of ['root', 'area', 'top']) {
      expect(q(container, id).hasAttribute('data-disabled')).toBe(true)
    }
    expect(hidden(container).disabled).toBe(true)
    const before = hidden(container).value
    await key(q(container, 'area'), 'ArrowRight')
    expect(hidden(container).value).toBe(before)
    setDisabled(false)
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(false)
    expect(hidden(container).disabled).toBe(false)
  })

  it('leaves out the handles with fixedArea and marks the root', async () => {
    layout()
    const { container } = render(() => cropper({ fixedArea: true }))
    await ready(container)
    expect(q(container, 'root').hasAttribute('data-fixed')).toBe(true)
    expect(q(container, 'area').hasAttribute('data-fixed')).toBe(true)
    expect(q(container, 'top')).toBeNull()
    expect(q(container, 'corner')).toBeNull()
  })

  it('takes labels for the texts', async () => {
    layout()
    const { container } = render(() =>
      cropper({ labels: { root: 'Recadrage', areaRoleDescription: 'zone' } }),
    )
    await ready(container)
    expect(q(container, 'root').getAttribute('aria-label')).toBe('Recadrage')
    expect(q(container, 'area').getAttribute('aria-roledescription')).toBe('zone')
  })

  it('names the root and the area with the Field label and describes the area with the Field description', async () => {
    layout()
    const { container } = render(() => (
      <Field.Root name="avatar">
        <Field.Label data-testid="fieldLabel">Avatar</Field.Label>
        <ImageCropper.Root data-testid="root">
          <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
            <ImageCropper.Image alt="A photo" src={SOURCE} />
            <ImageCropper.Area data-testid="area" />
          </ImageCropper.Viewport>
        </ImageCropper.Root>
        <Field.Description data-testid="description">Drag to crop</Field.Description>
      </Field.Root>
    ))
    await ready(container)
    const label = q(container, 'fieldLabel')
    const root = q(container, 'root')
    const area = q(container, 'area')
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(area.getAttribute('aria-labelledby')).toBe(label.id)
    expect(area.getAttribute('aria-describedby')).toContain(q(container, 'description').id)
    expect(hidden(container).name).toBe('avatar')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    await key(area, 'ArrowRight')
    expect(root.hasAttribute('data-dirty')).toBe(true)
  })

  it('marks the Field focused and touched as focus enters and leaves the root', async () => {
    layout()
    const { container } = render(() => (
      <Field.Root name="avatar">
        <ImageCropper.Root data-testid="root">
          <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
            <ImageCropper.Image alt="A photo" src={SOURCE} />
            <ImageCropper.Area data-testid="area" />
          </ImageCropper.Viewport>
        </ImageCropper.Root>
      </Field.Root>
    ))
    await ready(container)
    const root = q(container, 'root')
    q(container, 'area').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    expect(root.hasAttribute('data-touched')).toBe(false)
    q(container, 'area').blur()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('restores the crop on the form reset', async () => {
    layout()
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Form>
        {cropper({
          onValueChange,
          name: 'crop',
          defaultValue: { x: 10, y: 20, width: 100, height: 80 },
        })}
      </Form>
    ))
    await ready(container)
    const first = hidden(container).value
    await key(q(container, 'area'), 'ArrowRight')
    expect(hidden(container).value).not.toBe(first)
    container.querySelector('form')!.reset()
    await settle()
    expect(hidden(container).value).toBe(first)
    expect(onValueChange.mock.lastCall![1].reason).toBe('form-reset')
  })

  it('takes the state in class, style and render', async () => {
    layout()
    const { container } = render(() => (
      <ImageCropper.Root data-testid="root" className={(state) => (state.ready ? 'ready' : 'idle')}>
        <ImageCropper.Viewport
          style={(state) => ({
            width: '400px',
            height: '300px',
            'z-index': state.ready ? '2' : '1',
          })}
        >
          <ImageCropper.Image alt="A photo" src={SOURCE} />
          <ImageCropper.Area data-testid="area" />
        </ImageCropper.Viewport>
        <ImageCropper.Status
          data-testid="status"
          render={(props, state) => <p {...props} data-state={JSON.stringify(state)} />}
        />
      </ImageCropper.Root>
    ))
    await ready(container)
    expect(q(container, 'root').className).toBe('ready')
    expect(q(container, 'status').tagName).toBe('P')
    expect(q(container, 'status').getAttribute('role')).toBe('status')
    expect(q(container, 'status').getAttribute('data-state')).toBe('{}')
  })

  it('gives refs, attributes and handlers through on the parts', async () => {
    layout()
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    let image: HTMLElement | undefined
    const { container } = render(() => (
      <ImageCropper.Root
        data-testid="root"
        ref={(element: HTMLElement) => (root = element)}
        title="cropper"
        onClick={onClick}
      >
        <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
          <ImageCropper.Image
            data-testid="image"
            ref={(element: HTMLElement) => (image = element)}
            alt="A photo"
            src={SOURCE}
            crossOrigin="anonymous"
          />
          <ImageCropper.Area data-testid="area" aria-label="Crop" />
        </ImageCropper.Viewport>
      </ImageCropper.Root>
    ))
    await ready(container)
    expect(root).toBe(q(container, 'root'))
    expect(image).toBe(q(container, 'image'))
    expect(q(container, 'root').getAttribute('title')).toBe('cropper')
    expect(q(container, 'image').getAttribute('crossorigin')).toBe('anonymous')
    expect(q(container, 'area').getAttribute('aria-label')).toBe('Crop')
    q(container, 'root').click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('gives inputRef the hidden input and the id to the root', async () => {
    let input: HTMLInputElement | null = null
    const { container } = render(() =>
      cropper({
        id: 'cropper-root',
        inputRef: (element: HTMLInputElement | null) => (input = element),
      }),
    )
    await settle()
    expect(input).toBe(hidden(container))
    expect(q(container, 'root').id).toBe('cropper-root')
  })

  it('moves a handle to another position when its prop changes', async () => {
    layout()
    const [position, setPosition] = createSignal<'top' | 'left'>('top')
    const { container } = render(() => (
      <ImageCropper.Root data-testid="root">
        <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
          <ImageCropper.Image alt="A photo" src={SOURCE} />
          <ImageCropper.Area data-testid="area">
            <ImageCropper.Handle data-testid="handle" position={position()} />
          </ImageCropper.Area>
        </ImageCropper.Viewport>
      </ImageCropper.Root>
    ))
    await ready(container)
    const handle = q(container, 'handle')
    expect(handle.getAttribute('data-position')).toBe('top')
    expect(handle.style.left).toBe('50%')
    setPosition('left')
    await settle()
    expect(handle.getAttribute('data-position')).toBe('left')
    expect(handle.style.left).toBe('0%')
  })

  it('takes the grid rows and columns', async () => {
    layout()
    const { container } = render(() => (
      <ImageCropper.Root>
        <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
          <ImageCropper.Image alt="A photo" src={SOURCE} />
          <ImageCropper.Area data-testid="area">
            <ImageCropper.Grid data-testid="grid" rows={4} columns={5} />
          </ImageCropper.Area>
        </ImageCropper.Viewport>
      </ImageCropper.Root>
    ))
    await ready(container)
    expect(q(container, 'grid').getAttribute('data-rows')).toBe('4')
    expect(q(container, 'grid').getAttribute('data-columns')).toBe('5')
  })

  it('reports the loading status of the image', async () => {
    layout()
    const onLoadingStatusChange = vi.fn()
    const { container } = render(() => (
      <ImageCropper.Root>
        <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
          <ImageCropper.Image
            data-testid="image"
            alt="A photo"
            src={SOURCE}
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <ImageCropper.Area data-testid="area" />
        </ImageCropper.Viewport>
      </ImageCropper.Root>
    ))
    await ready(container)
    expect(onLoadingStatusChange).toHaveBeenCalledWith('loaded')
    expect(q(container, 'image').hasAttribute('data-loading')).toBe(false)
  })

  it('keeps the development warnings: a duplicate handle and a circle with a ratio', async () => {
    layout()
    const messages: string[] = []
    const record = (...args: unknown[]) => messages.push(args.map(String).join(' '))
    vi.spyOn(console, 'warn').mockImplementation(record)
    vi.spyOn(console, 'error').mockImplementation(record)
    const { container } = render(() => (
      <ImageCropper.Root shape="circle" aspectRatio={2}>
        <ImageCropper.Viewport style={{ width: '400px', height: '300px' }}>
          <ImageCropper.Image alt="A photo" src={SOURCE} />
          <ImageCropper.Area data-testid="area">
            <ImageCropper.Handle position="top" />
            <ImageCropper.Handle position="top" />
          </ImageCropper.Area>
        </ImageCropper.Viewport>
      </ImageCropper.Root>
    ))
    await ready(container)
    await settle()
    expect(messages).toEqual(expect.arrayContaining([expect.stringContaining('position="top"')]))
    expect(messages).toEqual(expect.arrayContaining([expect.stringContaining('circle')]))
  })
})
