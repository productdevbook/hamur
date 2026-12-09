import { describe, expect, it, vi } from 'vitest'
import { Breadcrumb } from '@base-ui/react/breadcrumb'
import { Menu } from '@base-ui/react/menu'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { Trail, wait } from './fixtures'

/**
 * Breadcrumb.Link, Breadcrumb.Page, Breadcrumb.Separator and Breadcrumb.Ellipsis: the link and its
 * `active` state, `render` for a router link, the text form of the current page and its absence
 * from the Tab order, a Link nested in the current Item that stays a plain link, the hidden
 * Separator and Ellipsis with their default glyphs, and the warning for a Separator inside an Item.
 * Decisions 3 to 5 and 14 and the Development warnings section of `docs/design/log/breadcrumb.md`;
 * 5.3, 5.5 and 5.10 of `breadcrumb-research.md`.
 */

function RouterLink(props: any) {
  const { to, ...other } = props
  return <a data-router-link="" href={to} {...other} />
}

function Single(props: { children?: any }) {
  return (
    <Breadcrumb.Root>
      <Breadcrumb.List>
        <Breadcrumb.Item>{props.children}</Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}

describe('<Breadcrumb.Link />', () => {
  const { render } = createRenderer()

  it('renders an a with its href and passes the anchor attributes through', async () => {
    await render(<Trail linkProps={{ target: '_blank', rel: 'noopener' }} />)
    const link = screen.getByRole('link', { name: 'Home' })
    expect(link).toBe(screen.getByTestId('link-0'))
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener')
  })

  it('marks an active Link with aria-current="page" and data-active and keeps its href', async () => {
    await render(<Trail current="link" />)
    const active = screen.getByTestId('link-3')
    expect(active).toHaveAttribute('aria-current', 'page')
    expect(active).toHaveAttribute('data-active')
    expect(active).toHaveAttribute('href', '/docs/components/navigation')
    expect(active).not.toHaveAttribute('aria-disabled')
  })

  it('marks no Link without active, beside an active one', async () => {
    await render(<Trail current="link" />)
    expect(screen.getByTestId('link-3')).toHaveAttribute('aria-current', 'page')
    for (const index of [0, 1, 2]) {
      expect(screen.getByTestId(`link-${index}`)).not.toHaveAttribute('aria-current')
      expect(screen.getByTestId(`link-${index}`)).not.toHaveAttribute('data-active')
    }
  })

  it('keeps an aria-current the app gives over the one active sets', async () => {
    await render(<Trail linkProps={{ active: true, 'aria-current': 'location' }} />)
    expect(screen.getByTestId('link-0')).toHaveAttribute('aria-current', 'location')
    expect(screen.getByTestId('link-0')).toHaveAttribute('data-active')
  })

  it('renders the app’s link component through render and hands it aria-current', async () => {
    await render(
      <Single>
        <Breadcrumb.Link active render={<RouterLink to="/docs" />}>
          Docs
        </Breadcrumb.Link>
      </Single>,
    )
    const link = screen.getByRole('link', { name: 'Docs' })
    expect(link).toHaveAttribute('data-router-link')
    expect(link).toHaveAttribute('href', '/docs')
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(link).toHaveAttribute('data-active')
  })

  it('is a Tab stop in DOM order', async () => {
    const { user } = await render(<Trail current="link" around />)
    await user.tab()
    expect(screen.getByTestId('before')).toHaveFocus()
    for (const name of ['Home', 'Docs', 'Components', 'Navigation']) {
      await user.tab()
      expect(screen.getByRole('link', { name })).toHaveFocus()
    }
    await user.tab()
    expect(screen.getByTestId('after')).toHaveFocus()
  })

  it.each([
    { name: 'a Page', currentLink: false },
    { name: 'an active Link', currentLink: true },
  ])(
    'leaves a Link in a Menu inside the Item of $name not current and not disabled',
    async ({ currentLink }) => {
      await render(
        <Breadcrumb.Root>
          <Breadcrumb.List>
            <Breadcrumb.Item>
              <Breadcrumb.Link href="/">Home</Breadcrumb.Link>
            </Breadcrumb.Item>
            <Breadcrumb.Separator />
            <Breadcrumb.Item>
              {currentLink ? (
                <Breadcrumb.Link href="/docs" active data-testid="current">
                  Docs
                </Breadcrumb.Link>
              ) : (
                <Breadcrumb.Page data-testid="current">Docs</Breadcrumb.Page>
              )}
              <Menu.Root open>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Breadcrumb.Link href="/docs/v2" data-testid="nested">
                        Docs v2
                      </Breadcrumb.Link>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            </Breadcrumb.Item>
          </Breadcrumb.List>
        </Breadcrumb.Root>,
      )
      expect(screen.getByTestId('current')).toHaveAttribute('aria-current', 'page')
      const nested = await screen.findByTestId('nested')
      expect(nested).not.toHaveAttribute('aria-current')
      expect(nested).not.toHaveAttribute('data-active')
      expect(nested).not.toHaveAttribute('aria-disabled')
      expect(nested).toHaveAttribute('href', '/docs/v2')
    },
  )
})

describe('<Breadcrumb.Page />', () => {
  const { render } = createRenderer()

  it('renders a span with aria-current="page" and no role, aria-disabled or tabindex', async () => {
    await render(<Trail />)
    const page = screen.getByTestId('page')
    expect(page.tagName).toBe('SPAN')
    expect(page).toHaveAttribute('aria-current', 'page')
    expect(page).not.toHaveAttribute('role')
    expect(page).not.toHaveAttribute('aria-disabled')
    expect(page).not.toHaveAttribute('tabindex')
    expect(page.textContent).toBe('Navigation')
  })

  it('is not a Tab stop: Tab from the last Link leaves the Root', async () => {
    const { user } = await render(<Trail around />)
    await user.tab()
    await user.tab()
    await user.tab()
    await user.tab()
    expect(screen.getByRole('link', { name: 'Components' })).toHaveFocus()
    await user.tab()
    expect(screen.getByTestId('after')).toHaveFocus()
  })
})

describe('<Breadcrumb.Separator />', () => {
  const { render } = createRenderer()

  it('renders an li hidden from assistive technology with / by default', async () => {
    await render(<Trail />)
    const separator = screen.getByTestId('separator-0')
    expect(separator.tagName).toBe('LI')
    expect(separator).toHaveAttribute('aria-hidden', 'true')
    expect(separator.textContent).toBe('/')
  })

  it('renders its children instead of /', async () => {
    await render(<Trail separatorProps={{ children: '›' }} />)
    expect(screen.getByTestId('separator-0').textContent).toBe('›')
    expect(screen.getByTestId('separator-1').textContent).toBe('/')
  })

  it('stays out of the accessible names of the Links around it', async () => {
    await render(<Trail current="link" />)
    expect(screen.getByTestId('link-0')).toHaveAccessibleName('Home')
    expect(screen.getByTestId('link-1')).toHaveAccessibleName('Docs')
    expect(screen.getByTestId('link-0').textContent).toBe('Home')
  })

  it('logs one development warning when rendered inside an Item', async () => {
    // React itself reports the li inside an li; the warning under test is Base UI's.
    const domNesting = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(async () => {
      await render(
        <Single>
          <Breadcrumb.Link href="/">Home</Breadcrumb.Link>
          <Breadcrumb.Separator />
        </Single>,
      )
      await wait(20)
    }).toWarnDev('Breadcrumb')
    domNesting.mockRestore()
  })

  it('does not warn beside the Items', async () => {
    await expect(async () => {
      await render(<Trail />)
      await wait(20)
    }).not.toWarnDev()
  })

  it('renders as a span inside an Item through render, hidden and without a warning', async () => {
    await expect(async () => {
      await render(
        <Single>
          <Breadcrumb.Link href="/">Home</Breadcrumb.Link>
          <Breadcrumb.Separator render={<span />} data-testid="separator" />
        </Single>,
      )
      await wait(20)
    }).not.toWarnDev()
    const separator = screen.getByTestId('separator')
    expect(separator.tagName).toBe('SPAN')
    expect(separator).toHaveAttribute('aria-hidden', 'true')
    expect(separator.textContent).toBe('/')
  })
})

describe('<Breadcrumb.Ellipsis />', () => {
  const { render } = createRenderer()

  it('renders a span hidden from assistive technology with … by default', async () => {
    await render(
      <Single>
        <Breadcrumb.Ellipsis data-testid="ellipsis" />
      </Single>,
    )
    const ellipsis = screen.getByTestId('ellipsis')
    expect(ellipsis.tagName).toBe('SPAN')
    expect(ellipsis).toHaveAttribute('aria-hidden', 'true')
    expect(ellipsis.textContent).toBe('…')
  })

  it('renders its children instead of …', async () => {
    await render(
      <Single>
        <Breadcrumb.Ellipsis data-testid="ellipsis">more</Breadcrumb.Ellipsis>
      </Single>,
    )
    expect(screen.getByTestId('ellipsis').textContent).toBe('more')
  })
})
