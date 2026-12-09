import { render } from '@solidjs/testing-library'
import { Toolbar } from '../src/toolbar'

describe('Toolbar', () => {
  // The upstream conformance tests of the items wrap them in React context providers; the same
  // checks run here inside a real toolbar.
  it('renders every part with its role, ref and attributes inside a toolbar', () => {
    const refs: Record<string, HTMLElement | null> = {}
    const { container } = render(() => (
      <Toolbar.Root orientation="vertical">
        <Toolbar.Group ref={(el) => (refs.group = el)} class="group">
          <Toolbar.Button ref={(el) => (refs.button = el)} class="button" />
          <Toolbar.Link ref={(el) => (refs.link = el)} href="#x" class="link" />
          <Toolbar.Input ref={(el) => (refs.input = el)} defaultValue="a" class="input" />
        </Toolbar.Group>
        <Toolbar.Separator />
      </Toolbar.Root>
    ))
    expect(container.firstElementChild?.getAttribute('role')).toBe('toolbar')
    expect(refs.group).toBeInstanceOf(HTMLDivElement)
    expect(refs.group?.getAttribute('role')).toBe('group')
    expect(refs.button).toBeInstanceOf(HTMLButtonElement)
    expect(refs.link).toBeInstanceOf(HTMLAnchorElement)
    expect(refs.input).toBeInstanceOf(HTMLInputElement)
    expect((refs.input as HTMLInputElement).value).toBe('a')
    for (const el of [refs.button, refs.link, refs.input]) {
      expect(el?.getAttribute('data-orientation')).toBe('vertical')
    }
    expect(container.querySelector('[role="separator"]')?.getAttribute('aria-orientation')).toBe(
      'horizontal',
    )
  })
})
