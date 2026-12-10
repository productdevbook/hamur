import { describe, expect, it } from 'vitest'
import { ColorSwatch } from '@base-ui/react/color-swatch'
import { ColorPicker } from '@base-ui/react/color-picker'
import { createRenderer } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of ColorSwatch. Upstream has no color swatch, so this file is the spec
 * (`docs/design/log/color-picker.md` row 10, on top of section 5 of `color-picker-research.md`):
 * a `role="img"` named by the color's description, without a role description, usable alone and
 * inside `ColorPicker.Root`, where it shows the picker's color.
 */

const swatch = () => screen.getByTestId('swatch')

describe('<ColorSwatch />', () => {
  const { render } = createRenderer()

  it('is an image named by the color, without a role description', async () => {
    await render(<ColorSwatch.Root color="#ff0000" data-testid="swatch" />)
    expect(screen.getByRole('img')).toBe(swatch())
    expect(swatch().getAttribute('aria-label')).not.toBe(null)
    expect(swatch().getAttribute('aria-label')).not.toBe('')
    expect(swatch()).not.toHaveAttribute('aria-roledescription')
  })

  it('names different colors differently', async () => {
    const { setProps } = await render(<ColorSwatch.Root color="#ff0000" data-testid="swatch" />)
    const red = swatch().getAttribute('aria-label')
    await setProps({ color: '#0000ff' })
    expect(swatch().getAttribute('aria-label')).not.toBe(red)
  })

  it('names a color by its parsed value, whatever the syntax', async () => {
    const { setProps } = await render(<ColorSwatch.Root color="#ff0000" data-testid="swatch" />)
    const red = swatch().getAttribute('aria-label')
    await setProps({ color: 'rgb(255 0 0)' })
    expect(swatch().getAttribute('aria-label')).toBe(red)
    await setProps({ color: 'RED' })
    expect(swatch().getAttribute('aria-label')).toBe(red)
  })

  it('says how transparent a color below alpha 1 is and sets data-transparent', async () => {
    const { setProps } = await render(<ColorSwatch.Root color="#ff0000" data-testid="swatch" />)
    expect(swatch()).not.toHaveAttribute('data-transparent')
    expect(swatch().getAttribute('aria-label')).not.toMatch(/transparent/)
    await setProps({ color: 'rgb(255 0 0 / 0.25)' })
    expect(swatch()).toHaveAttribute('data-transparent')
    expect(swatch().getAttribute('aria-label')).toMatch(/, 75% transparent$/)
  })

  it('lets aria-label and aria-labelledby win over the description', async () => {
    await render(
      <div>
        <span id="token">Brand red</span>
        <ColorSwatch.Root color="#ff0000" data-testid="labelled" aria-label="Danger" />
        <ColorSwatch.Root color="#ff0000" data-testid="labelledby" aria-labelledby="token" />
      </div>,
    )
    expect(screen.getByTestId('labelled')).toHaveAccessibleName('Danger')
    expect(screen.getByTestId('labelledby')).toHaveAccessibleName('Brand red')
    expect(screen.getByTestId('labelledby')).not.toHaveAttribute('aria-label')
  })

  it('sets --color and --color-opaque', async () => {
    await render(<ColorSwatch.Root color="rgb(255 0 0 / 0.25)" data-testid="swatch" />)
    const color = swatch().style.getPropertyValue('--color')
    const opaque = swatch().style.getPropertyValue('--color-opaque')
    expect(color).not.toBe('')
    expect(opaque).not.toBe('')
    expect(opaque).not.toBe(color)
  })

  it('is named "No color" with data-empty for null', async () => {
    await render(<ColorSwatch.Root color={null} data-testid="swatch" />)
    expect(swatch()).toHaveAccessibleName('No color')
    expect(swatch()).toHaveAttribute('data-empty')
  })

  it('renders another element with render', async () => {
    await render(<ColorSwatch.Root color="#ff0000" data-testid="swatch" render={<span />} />)
    expect(swatch().tagName).toBe('SPAN')
    expect(swatch()).toHaveAttribute('role', 'img')
  })

  describe('inside ColorPicker.Root', () => {
    it("shows the picker's color and its getColorName", async () => {
      const { user } = await render(
        <ColorPicker.Root
          aria-label="Background"
          defaultValue="#6699cc"
          getColorName={() => 'Ocean'}
        >
          <ColorPicker.Area>
            <ColorPicker.AreaThumb data-testid="thumb" />
          </ColorPicker.Area>
          <ColorSwatch.Root data-testid="swatch" />
        </ColorPicker.Root>,
      )
      expect(swatch()).toHaveAccessibleName('Ocean')
      const before = swatch().style.getPropertyValue('--color')
      expect(before).not.toBe('')
      const x = screen
        .getByTestId('thumb')
        .querySelector<HTMLInputElement>('input[aria-orientation="horizontal"]')!
      await act(() => x.focus())
      await user.keyboard('{ArrowRight}')
      expect(swatch().style.getPropertyValue('--color')).not.toBe(before)
    })

    it('shows its own color prop instead of the picker color', async () => {
      await render(
        <ColorPicker.Root aria-label="Background">
          <ColorSwatch.Root data-testid="swatch" color="#ff0000" />
        </ColorPicker.Root>,
      )
      expect(swatch()).not.toHaveAttribute('data-empty')
      expect(swatch()).not.toHaveAccessibleName('No color')
    })
  })
})
