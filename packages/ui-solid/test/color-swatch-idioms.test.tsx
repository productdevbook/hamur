import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { ColorPicker } from '../src/color-picker'
import { ColorSwatch } from '../src/color-swatch'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const q = (container: Element, id = 'swatch') =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!

describe('ColorSwatch idioms', () => {
  it('renders an image named by its color with the color variables and the state attributes', async () => {
    const { container } = render(() => <ColorSwatch.Root data-testid="swatch" color="#ff0000" />)
    await settle()
    const swatch = q(container)
    expect(swatch.tagName).toBe('DIV')
    expect(swatch.getAttribute('role')).toBe('img')
    expect(swatch.getAttribute('aria-label')).toBeTruthy()
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
    expect(swatch.style.getPropertyValue('--color-opaque')).not.toBe('')
    expect(swatch.hasAttribute('data-empty')).toBe(false)
    expect(swatch.hasAttribute('data-transparent')).toBe(false)
  })

  it('names no color, and a color below alpha 1 as transparent', async () => {
    const empty = render(() => <ColorSwatch.Root data-testid="swatch" color={null} />)
    await settle()
    expect(q(empty.container).hasAttribute('data-empty')).toBe(true)
    expect(q(empty.container).getAttribute('aria-label')).toBe('No color')
    empty.unmount()
    const { container } = render(() => (
      <ColorSwatch.Root data-testid="swatch" color="rgb(255 0 0 / 0.25)" />
    ))
    await settle()
    expect(q(container).hasAttribute('data-transparent')).toBe(true)
    expect(q(container).getAttribute('aria-label')).toMatch(/75% transparent$/)
  })

  it('follows a color signal and writes the name and variables again', async () => {
    const [color, setColor] = createSignal<string | null>('#ff0000')
    const { container } = render(() => <ColorSwatch.Root data-testid="swatch" color={color()} />)
    await settle()
    const swatch = q(container)
    const red = swatch.getAttribute('aria-label')
    const redCss = swatch.style.getPropertyValue('--color')
    setColor('#0000ff')
    await settle()
    expect(swatch.getAttribute('aria-label')).not.toBe(red)
    expect(swatch.style.getPropertyValue('--color')).not.toBe(redCss)
    setColor(null)
    await settle()
    expect(swatch.hasAttribute('data-empty')).toBe(true)
  })

  it('keeps an author aria-label or aria-labelledby over the generated name', async () => {
    const { container } = render(() => (
      <div>
        <span id="token">Brand</span>
        <ColorSwatch.Root data-testid="label" color="#ff0000" aria-label="Danger" />
        <ColorSwatch.Root data-testid="by" color="#ff0000" aria-labelledby="token" />
      </div>
    ))
    await settle()
    expect(q(container, 'label').getAttribute('aria-label')).toBe('Danger')
    expect(q(container, 'by').hasAttribute('aria-label')).toBe(false)
    expect(q(container, 'by').getAttribute('aria-labelledby')).toBe('token')
  })

  it('names the color with labels, getColorName and locale', async () => {
    const [labels, setLabels] = createSignal({ noColor: 'Nothing' })
    const named = render(() => (
      <ColorSwatch.Root data-testid="swatch" color={null} labels={labels()} />
    ))
    await settle()
    expect(q(named.container).getAttribute('aria-label')).toBe('Nothing')
    setLabels({ noColor: 'Empty' })
    await settle()
    expect(q(named.container).getAttribute('aria-label')).toBe('Empty')
    named.unmount()
    const custom = render(() => (
      <ColorSwatch.Root data-testid="swatch" color="#ff0000" getColorName={() => 'Ocean'} />
    ))
    await settle()
    expect(q(custom.container).getAttribute('aria-label')).toBe('Ocean')
    custom.unmount()
    const french = render(() => (
      <ColorSwatch.Root data-testid="swatch" color="rgb(255 0 0 / 0.25)" locale="fr" />
    ))
    await settle()
    expect(q(french.container).getAttribute('aria-label')).toMatch(/75\s?% transparent$/)
  })

  it('takes className, style, children and render as functions of the state', async () => {
    const { container } = render(() => (
      <>
        <ColorSwatch.Root
          data-testid="a"
          color={null}
          className={(state) => (state.empty ? 'is-empty' : 'has-color')}
          style={(state) => ({ opacity: state.empty ? '0.5' : '1' })}
        />
        <ColorSwatch.Root
          data-testid="b"
          color="#ff0000"
          render={(props, state) => (
            <section {...props} data-render-empty={String(state.empty)}>
              inner
            </section>
          )}
        />
      </>
    ))
    await settle()
    const a = q(container, 'a')
    expect(a.className).toBe('is-empty')
    expect(a.style.opacity).toBe('0.5')
    expect(a.style.getPropertyValue('--color')).toBe('transparent')
    const b = q(container, 'b')
    expect(b.tagName).toBe('SECTION')
    expect(b.getAttribute('role')).toBe('img')
    expect(b.getAttribute('data-render-empty')).toBe('false')
  })

  it('gives its element to ref, and passes attributes and the author style through', async () => {
    let element: HTMLElement | undefined
    const { container } = render(() => (
      <ColorSwatch.Root
        data-testid="swatch"
        color="#00ff00"
        ref={(el) => (element = el)}
        id="own"
        title="Green"
        style={{ width: '10px' }}
      />
    ))
    await settle()
    const swatch = q(container)
    expect(element).toBe(swatch)
    expect(swatch.id).toBe('own')
    expect(swatch.getAttribute('title')).toBe('Green')
    expect(swatch.style.width).toBe('10px')
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
  })

  it('shows the color of a ColorPicker.Root and its getColorName, unless it has its own color', async () => {
    const { container } = render(() => (
      <ColorPicker.Root aria-label="Background" defaultValue="#6699cc" getColorName={() => 'Ocean'}>
        <ColorSwatch.Root data-testid="swatch" />
        <ColorSwatch.Root data-testid="own" color="#ff0000" />
        <ColorPicker.Swatch data-testid="alias" />
      </ColorPicker.Root>
    ))
    await settle()
    expect(q(container).getAttribute('aria-label')).toBe('Ocean')
    expect(q(container).style.getPropertyValue('--color')).not.toBe('')
    expect(q(container, 'own').style.getPropertyValue('--color')).not.toBe(
      q(container).style.getPropertyValue('--color'),
    )
    expect(q(container, 'own').getAttribute('aria-label')).toBe('Ocean')
    expect(q(container, 'alias').getAttribute('aria-label')).toBe('Ocean')
  })
})
