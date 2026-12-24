import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { PreviewCard } from '@base-ui/react/preview-card'
import { createRenderer, isJSDOM } from '#test-utils'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/warn'
import { tick } from '../neutral/timing'
import {
  Citation,
  Cited,
  InDialog,
  SOURCES,
  Scene,
  Streaming,
  byTestId,
  clickLink,
  hover,
  ported,
  press,
  queryTestId,
  trackWarnings,
  waitForClosed,
  waitForOpen,
} from './fixtures'
import type { Controls } from './fixtures'

const one = () => byTestId('one')
const many = () => byTestId('many')
const popup = () => byTestId('popup')
const status = () => byTestId('status')
const entry = (id: string) => byTestId(`entry-${id}`)
const back = (id: string) => byTestId(`back-${id}`)
const shownPage = () =>
  SOURCES.map(({ id }) => id).filter((id) => {
    const page = queryTestId(`page-${id}`)
    return page !== null && !page.hasAttribute('hidden')
  })

describe.skipIf(!ported)('<Citation />', () => {
  const { render, renderToString } = createRenderer()

  beforeEach(() => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = true
    resetLoggedWarnings()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  })

  describe('markup', () => {
    it('numbers a Trigger by the order of the sources and names it after its source', async () => {
      await render(<Scene />)

      expect(one().tagName).toBe('BUTTON')
      expect(one()).toHaveAttribute('type', 'button')
      expect(one().textContent).toBe('1')
      expect(one()).toHaveAttribute('aria-label', 'Source 1: Alpha report')
      expect(one()).toHaveAttribute('data-count', '1')
      expect(one()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(one()).toHaveAttribute('aria-expanded', 'false')
    })

    it('joins a run of three sources and names all their numbers', async () => {
      await render(<Scene />)

      expect(many().textContent).toBe('1–3')
      expect(many()).toHaveAttribute('aria-label', 'Sources 1–3')
      expect(many()).toHaveAttribute('data-count', '3')
    })

    it('sorts, lists and deduplicates the numbers of a marker', async () => {
      trackWarnings()
      await render(<Scene manyProps={{ sources: ['gamma', 'alpha', 'alpha', 'missing'] }} />)

      expect(many().textContent).toBe('1, 3')
      expect(many()).toHaveAttribute('data-count', '2')
    })

    it('keeps the children and the name the app gives', async () => {
      await render(<Scene oneProps={{ children: 'example.com', 'aria-label': 'example.com 1' }} />)

      expect(one().textContent).toBe('example.com')
      expect(one()).toHaveAttribute('aria-label', 'example.com 1')
    })

    it('reads the names from labels, and leaves the name to the text for an empty one', async () => {
      await render(
        <Scene rootProps={{ labels: { trigger: 'Quelle {number}, {title}', triggerMany: '' } }} />,
      )

      expect(one()).toHaveAttribute('aria-label', 'Quelle 1, Alpha report')
      expect(many()).not.toHaveAttribute('aria-label')
    })

    it('renders the list and its entries as ol and li', async () => {
      await render(<Scene />)

      expect(byTestId('list').tagName).toBe('OL')
      expect(SOURCES.map(({ id }) => entry(id).tagName)).toEqual(['LI', 'LI', 'LI'])
    })

    it('gives the entries their number, an id and tabindex -1', async () => {
      await render(<Scene />)

      SOURCES.forEach(({ id }, index) => {
        expect(entry(id)).toHaveAttribute('value', String(index + 1))
        expect(entry(id).id).toMatch(new RegExp(`-source-${index + 1}$`))
        expect(entry(id)).toHaveAttribute('tabindex', '-1')
      })
    })

    it('links a NoteRef to the entry of its source', async () => {
      await render(<Scene markers={<Citation.NoteRef data-testid="note" source="beta" />} />)

      const note = byTestId('note')
      expect(note.tagName).toBe('A')
      expect(note.textContent).toBe('2')
      expect(note).toHaveAttribute('aria-label', 'Note 2')
      expect(note).toHaveAttribute('href', `#${entry('beta').id}`)
    })

    it('gives two Roots different ids', async () => {
      await render(
        <div>
          <Cited name="a-" />
          <Cited name="b-" />
        </div>,
      )

      expect(byTestId('a-entry-alpha').id).not.toBe(byTestId('b-entry-alpha').id)
    })

    it('renders a Trigger of an unknown source as a span', async () => {
      trackWarnings()
      await render(<Scene oneProps={{ sources: 'nope' }} />)

      expect(one().tagName).toBe('SPAN')
    })

    it('marks an unknown source with a warning, and no popup opens from it', async () => {
      const warnings = trackWarnings()
      const { user } = await render(
        <Scene
          oneProps={{ sources: 'nope' }}
          markers={<Citation.NoteRef data-testid="note" source="nope" />}
        />,
      )

      expect(one().textContent).toBe('?')
      expect(one()).toHaveAttribute('data-unresolved')
      expect(one()).not.toHaveAttribute('aria-haspopup')
      expect(one()).not.toHaveAttribute('tabindex')
      expect(byTestId('note')).toHaveAttribute('data-unresolved')
      expect(byTestId('note')).not.toHaveAttribute('href')
      await waitFor(() => {
        expect(warnings().filter((text) => text.includes('"nope"')).length).toBe(1)
      })

      await user.click(one())

      expect(queryTestId('popup')).toBe(null)
    })
  })

  describe('back links', () => {
    it('goes to the marker that cites the source', async () => {
      await render(<Scene manyProps={{ sources: 'beta' }} />)

      await waitFor(() => {
        expect(back('alpha')).toHaveAttribute('href', `#${one().id}`)
      })
      expect(back('beta')).toHaveAttribute('href', `#${many().id}`)
      expect(back('alpha')).toHaveAttribute('aria-label', 'Back to text')
      expect(back('alpha').textContent).toBe('↩')
    })

    it('renders none for a source no marker cites', async () => {
      await render(<Scene manyProps={{ sources: 'beta' }} />)

      await waitFor(() => {
        expect(queryTestId('back-alpha')).not.toBe(null)
      })
      expect(queryTestId('back-gamma')).toBe(null)
    })

    const threeLinks = (source: { id: string }) => (
      <span>
        <Citation.BackLink data-testid={`first-${source.id}`} reference={1} />
        <Citation.BackLink data-testid={`second-${source.id}`} reference={2} />
        <Citation.BackLink data-testid={`third-${source.id}`} reference={3} />
      </span>
    )

    it('renders none past the last reference', async () => {
      await render(<Scene backLinks={threeLinks} />)

      await waitFor(() => {
        expect(queryTestId('second-alpha')).not.toBe(null)
      })
      expect(queryTestId('third-alpha')).toBe(null)
    })

    it('renders one lettered link per reference', async () => {
      await render(<Scene backLinks={threeLinks} />)

      await waitFor(() => {
        expect(queryTestId('second-alpha')?.textContent).toBe('b')
      })
      expect(byTestId('first-alpha').textContent).toBe('a')
      expect(byTestId('first-alpha')).toHaveAttribute('aria-label', 'Back to text, reference a')
      expect(byTestId('first-alpha')).toHaveAttribute('href', `#${one().id}`)
      expect(byTestId('second-alpha')).toHaveAttribute('href', `#${many().id}`)
      expect(byTestId('first-beta').textContent).toBe('↩')
    })
  })

  describe('the popup', () => {
    it('opens on a press as a dialog named by its Title, with focus on the popup', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange }} />)

      await press(user, 'one')
      await waitForOpen()

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(popup()).toHaveAttribute('role', 'dialog')
      expect(popup()).toHaveAttribute('aria-labelledby', byTestId('title').id)
      expect(byTestId('title').textContent).toBe('Source 1')
      expect(one()).toHaveAttribute('aria-expanded', 'true')
      expect(one()).toHaveAttribute('data-popup-open')
      expect(many()).toHaveAttribute('aria-expanded', 'false')
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })

    it('opens with Enter and Escape returns focus to the marker', async () => {
      const { user } = await render(<Scene />)
      await act(async () => one().focus())

      await user.keyboard('{Enter}')
      await waitForOpen()
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.keyboard('{Escape}')
      await waitForClosed()

      await waitFor(() => {
        expect(one()).toHaveFocus()
      })
    })

    it('does not open on keyboard focus', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await render(<Scene />)
        await act(async () => one().focus())
        await tick(1000)

        expect(queryTestId('popup')).toBe(null)
      } finally {
        vi.useRealTimers()
      }
    })

    it('opens on hover after 300 ms without moving focus', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await render(<Scene />)
        await act(async () => byTestId('before').focus())

        await hover(one())
        await tick(299)
        expect(queryTestId('popup')).toBe(null)
        await tick(1)

        expect(queryTestId('popup')).not.toBe(null)
        expect(byTestId('before')).toHaveFocus()

        await act(async () => {
          fireEvent.click(one(), { detail: 1 })
        })
        expect(one()).toHaveAttribute('aria-expanded', 'true')
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not open on hover with openOnHover false', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await render(<Scene oneProps={{ openOnHover: false }} />)

        await hover(one())
        await tick(1000)

        expect(queryTestId('popup')).toBe(null)
      } finally {
        vi.useRealTimers()
      }
    })

    it('closes with Close and with a second press of the marker', async () => {
      const { user } = await render(<Scene />)

      await press(user, 'one')
      await waitForOpen()
      await press(user, 'close')
      await waitForClosed()

      await press(user, 'one')
      await waitForOpen()
      await press(user, 'one')
      await waitForClosed()
    })
  })

  describe('pages', () => {
    it('shows the page of a marker with one source', async () => {
      const { user } = await render(<Scene />)

      await press(user, 'one')
      await waitForOpen()

      expect(shownPage()).toEqual(['alpha'])
    })

    it('renders no pager and no other page for a marker with one source', async () => {
      const { user } = await render(<Scene />)

      await press(user, 'one')
      await waitForOpen()

      expect(queryTestId('previous')).toBe(null)
      expect(queryTestId('next')).toBe(null)
      expect(queryTestId('page-beta')).toBe(null)
    })

    it('pages through the sources, staying focusable and put at each end', async () => {
      const { user } = await render(<Scene />)
      await press(user, 'many')
      await waitForOpen()

      expect(shownPage()).toEqual(['alpha'])
      expect(status().textContent).toBe('')
      expect(status()).toHaveAttribute('role', 'status')
      expect(byTestId('previous')).toHaveAttribute('aria-label', 'Previous source')
      expect(byTestId('previous')).toHaveAttribute('aria-disabled', 'true')
      expect(byTestId('previous')).not.toHaveAttribute('disabled')
      await press(user, 'previous')
      expect(shownPage()).toEqual(['alpha'])
      expect(status().textContent).toBe('')

      await press(user, 'next')

      expect(shownPage()).toEqual(['beta'])
      expect(byTestId('title').textContent).toBe('Source 2')
      await waitFor(() => {
        expect(status().textContent).toBe('2 of 3')
      })
      expect(byTestId('next')).toHaveFocus()

      await press(user, 'next')
      await press(user, 'next')

      expect(shownPage()).toEqual(['gamma'])
      expect(byTestId('next')).toHaveAttribute('aria-disabled', 'true')
      expect(byTestId('next')).toHaveFocus()
    })

    it.each([
      { how: 'a press', open: 'press' },
      { how: 'a key', open: 'key' },
    ])(
      'shows the first source of the marker that took the popup over by $how',
      async ({ open }) => {
        const { user } = await render(
          <Scene
            oneProps={{ openOnHover: false }}
            manyProps={{ openOnHover: false, sources: ['beta', 'gamma'] }}
          />,
        )
        const take = async (id: string) => {
          if (open === 'press') {
            await press(user, id)
          } else {
            await act(async () => byTestId(id).focus())
            await user.keyboard('{Enter}')
          }
        }

        await take('many')
        await waitForOpen()
        await press(user, 'next')
        expect(shownPage()).toEqual(['gamma'])

        await take('one')
        await waitFor(() => {
          expect(shownPage()).toEqual(['alpha'])
        })
        expect(status().textContent).toBe('')

        await take('many')
        await waitFor(() => {
          expect(shownPage()).toEqual(['beta'])
        })
        expect(status().textContent).toBe('')
      },
    )

    it.each([
      { how: 'a press', open: 'press', openOnHover: false },
      { how: 'a press after a hover', open: 'press', openOnHover: true },
      { how: 'a key', open: 'key', openOnHover: true },
    ])(
      'moves focus to the popup when another marker takes it over by $how',
      async ({ open, openOnHover }) => {
        const { user } = await render(
          <Scene oneProps={{ openOnHover }} manyProps={{ openOnHover }} />,
        )
        await press(user, 'one')
        await waitForOpen()
        await waitFor(() => {
          expect(popup()).toHaveFocus()
        })

        await act(async () => many().focus())
        expect(many()).toHaveFocus()
        if (open === 'press') await press(user, 'many')
        else await user.keyboard('{Enter}')

        await waitFor(() => {
          expect(many()).toHaveAttribute('aria-expanded', 'true')
        })
        await waitFor(() => {
          expect(popup()).toHaveFocus()
        })
        await user.keyboard('{Escape}')
        await waitForClosed()
        await waitFor(() => {
          expect(many()).toHaveFocus()
        })
      },
    )

    it('leaves focus where it is when a hover on another marker takes the popup over', async () => {
      const { user } = await render(<Scene manyProps={{ delay: 0 }} />)
      await press(user, 'one')
      await waitForOpen()
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await act(async () => one().focus())

      await hover(many())
      await waitFor(() => {
        expect(many()).toHaveAttribute('aria-expanded', 'true')
      })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })

      expect(one()).toHaveFocus()
    })

    it('shows the first source of the marker the pointer moves to', async () => {
      const { user } = await render(
        <Scene oneProps={{ delay: 0 }} manyProps={{ delay: 0, sources: ['beta', 'gamma'] }} />,
      )
      await press(user, 'many')
      await waitForOpen()
      await press(user, 'next')
      expect(shownPage()).toEqual(['gamma'])

      await hover(one())

      await waitFor(() => {
        expect(shownPage()).toEqual(['alpha'])
      })
      expect(status().textContent).toBe('')
    })

    it('starts at the first source again after a close', async () => {
      const { user } = await render(<Scene />)
      await press(user, 'many')
      await waitForOpen()
      await press(user, 'next')
      await press(user, 'close')
      await waitForClosed()

      await press(user, 'many')
      await waitForOpen()

      expect(shownPage()).toEqual(['alpha'])
      expect(status().textContent).toBe('')
    })

    it('leaves the popup with Tab to what follows the marker that now holds it', async () => {
      const { user } = await render(
        <Scene oneProps={{ openOnHover: false }} manyProps={{ openOnHover: false }} />,
      )
      await press(user, 'one')
      await waitForOpen()
      await press(user, 'many')
      await waitFor(() => {
        expect(queryTestId('next')).not.toBeNull()
      })

      await user.tab()
      await waitFor(() => {
        expect(popup()).toContainElement(document.activeElement as HTMLElement)
      })
      for (
        let step = 0;
        step < 10 && queryTestId('popup')?.contains(document.activeElement);
        step += 1
      ) {
        await user.tab()
      }

      await waitFor(() => {
        expect(byTestId('after')).toHaveFocus()
      })
    })
  })

  describe('navigation', () => {
    it('goes from the popup to the entry, and focus does not return to the marker', async () => {
      const onNavigate = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onNavigate, onOpenChange }} />)
      await press(user, 'many')
      await waitForOpen()
      await press(user, 'next')
      const link = byTestId('list-link')
      expect(link.textContent).toBe('Show in source list')
      expect(link).toHaveAttribute('href', `#${entry('beta').id}`)

      const followed = await clickLink(link)
      await waitForClosed()

      expect(followed).toBe(true)
      expect(onNavigate).toHaveBeenCalledTimes(1)
      expect(onNavigate.mock.calls[0][0]).toMatchObject({
        type: 'list',
        source: 'beta',
        reason: 'link-press',
      })
      expect(onNavigate.mock.calls[0][0].target).toBe(entry('beta'))
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('link-press')
      expect(entry('beta')).toHaveFocus()
      expect(entry('beta')).toHaveAttribute('data-active')
      expect(entry('alpha')).not.toHaveAttribute('data-active')
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      expect(entry('beta')).toHaveFocus()
    })

    it('goes back to the marker last used, and clears the pair on a press outside', async () => {
      const onNavigate = vi.fn()
      await render(
        <Scene
          rootProps={{ onNavigate }}
          markers={
            <span>
              <Citation.NoteRef data-testid="note-first" source="beta" />
              <Citation.NoteRef data-testid="note-second" source="beta" />
            </span>
          }
          manyProps={{ sources: 'gamma' }}
        />,
      )
      await waitFor(() => {
        expect(back('beta')).toHaveAttribute('href', `#${byTestId('note-first').id}`)
      })

      await clickLink(byTestId('note-second'))

      expect(entry('beta')).toHaveFocus()
      expect(onNavigate.mock.calls[0][0]).toMatchObject({ type: 'note', source: 'beta' })
      expect(byTestId('note-second')).toHaveAttribute('data-active')
      expect(byTestId('note-first')).not.toHaveAttribute('data-active')
      expect(back('beta')).toHaveAttribute('href', `#${byTestId('note-second').id}`)

      await clickLink(back('beta'))

      expect(byTestId('note-second')).toHaveFocus()
      expect(onNavigate.mock.calls[1][0]).toMatchObject({ type: 'back', source: 'beta' })

      await act(async () => {
        fireEvent.pointerDown(byTestId('before'))
      })
      expect(byTestId('note-second')).not.toHaveAttribute('data-active')
      expect(entry('beta')).not.toHaveAttribute('data-active')
    })

    it('stops the move and the default when onNavigate calls preventDefault', async () => {
      const onNavigate = vi.fn((details: any) => details.event.preventDefault())
      const { user } = await render(
        <Scene
          rootProps={{ onNavigate }}
          markers={<Citation.NoteRef data-testid="note" source="beta" />}
        />,
      )
      await press(user, 'one')
      await waitForOpen()

      expect(await clickLink(byTestId('list-link'))).toBe(false)
      expect(queryTestId('popup')).not.toBe(null)
      expect(entry('alpha')).not.toHaveFocus()

      expect(await clickLink(byTestId('note'))).toBe(false)
      expect(entry('beta')).not.toHaveFocus()

      expect(await clickLink(back('beta'))).toBe(false)
      expect(byTestId('note')).not.toHaveFocus()
      expect(onNavigate).toHaveBeenCalledTimes(3)
    })

    it.each([{ key: 'ctrlKey' }, { key: 'metaKey' }, { key: 'shiftKey' }])(
      'leaves a click with $key to the browser',
      async ({ key }) => {
        const onNavigate = vi.fn()
        await render(
          <Scene
            rootProps={{ onNavigate }}
            markers={<Citation.NoteRef data-testid="note" source="beta" />}
          />,
        )

        expect(await clickLink(byTestId('note'), { [key]: true })).toBe(true)

        expect(onNavigate).not.toHaveBeenCalled()
        expect(entry('beta')).not.toHaveFocus()
      },
    )
  })

  describe('streaming', () => {
    it('resolves a marker once its source arrives and keeps the numbers', async () => {
      trackWarnings()
      const controls: Controls = {}
      const { user } = await render(<Streaming controls={controls} initial={[SOURCES[0]]} />)
      expect(byTestId('late').textContent).toBe('?')
      expect(byTestId('note')).not.toHaveAttribute('href')

      await act(async () => controls.setSources!(SOURCES))

      await waitFor(() => {
        expect(byTestId('late').textContent).toBe('2')
      })
      expect(byTestId('late').tagName).toBe('BUTTON')
      expect(byTestId('note').getAttribute('href')).toMatch(/-source-2$/)
      expect(one().textContent).toBe('1')

      await press(user, 'late')
      await waitForOpen()
      expect(byTestId('title').textContent).toBe('Source 2')
    })

    it('closes with missing when the open marker is removed', async () => {
      const controls: Controls = {}
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Streaming controls={controls} initial={SOURCES} rootProps={{ onOpenChange }} />,
      )
      await press(user, 'many')
      await waitForOpen()

      await act(async () => controls.setMany!(false))
      await waitForClosed()

      expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('missing')
    })

    it('stays open when a source is appended', async () => {
      const controls: Controls = {}
      const { user } = await render(<Streaming controls={controls} initial={SOURCES.slice(0, 2)} />)
      await press(user, 'many')
      await waitForOpen()

      await act(async () => controls.setSources!(SOURCES))

      expect(byTestId('title').textContent).toBe('Source 1')
      expect(byTestId('many')).toHaveAttribute('aria-expanded', 'true')
    })
  })

  it('letters the back links in the order of the text after its markers move', async () => {
    function Moving() {
      const [ids, setIds] = React.useState(['x', 'y'])
      return (
        <div>
          <button type="button" data-testid="move" onClick={() => setIds(['y', 'x'])}>
            Move
          </button>
          <Citation.Root sources={SOURCES}>
            {ids.map((id) => (
              <Citation.NoteRef key={id} id={id} source="alpha" />
            ))}
            <Citation.List>
              <Citation.ListItem source="alpha">
                <Citation.BackLink data-testid="first" reference={1} />
              </Citation.ListItem>
            </Citation.List>
          </Citation.Root>
        </div>
      )
    }
    const { user } = await render(<Moving />)
    await waitFor(() => {
      expect(byTestId('first')).toHaveAttribute('href', '#x')
    })
    await press(user, 'move')
    await waitFor(() => {
      expect(byTestId('first')).toHaveAttribute('href', '#y')
    })
  })

  it('passes the sources of the open marker to a function child', async () => {
    const { user } = await render(
      <Citation.Root sources={SOURCES}>
        {({ payload }: { payload?: { title: string }[] }) => (
          <div>
            <Citation.Trigger data-testid="many" sources={['beta', 'gamma']} />
            <output data-testid="payload">
              {payload?.map((source) => source.title).join(', ') ?? 'none'}
            </output>
          </div>
        )}
      </Citation.Root>,
    )

    await press(user, 'many')

    await waitFor(() => {
      expect(screen.getByTestId('payload').textContent).toBe('Beta survey, Gamma notes')
    })
  })

  describe('with a PreviewCard', () => {
    it('keeps the NoteRef a link to its entry and shows the card on hover', async () => {
      await render(
        <Citation.Root sources={SOURCES}>
          <PreviewCard.Root>
            <PreviewCard.Trigger
              delay={0}
              render={<Citation.NoteRef data-testid="note" source="beta" />}
            />
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="card">Beta survey</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
          <Citation.List>
            <Citation.ListItem source="beta" data-testid="entry-beta">
              Beta survey
              <Citation.BackLink data-testid="back-beta" />
            </Citation.ListItem>
          </Citation.List>
        </Citation.Root>,
      )
      const note = byTestId('note')
      expect(note.tagName).toBe('A')
      expect(note).toHaveAttribute('href', `#${entry('beta').id}`)
      expect(note).toHaveAttribute('aria-label', 'Note 2')
      await waitFor(() => {
        expect(back('beta')).toHaveAttribute('href', `#${note.id}`)
      })

      await hover(note)
      await waitForOpen('card')

      await clickLink(note)
      expect(entry('beta')).toHaveFocus()
    })
  })

  describe('server rendering', () => {
    function Document(props: { references?: (string | string[])[] }) {
      return (
        <Scene
          rootProps={{ references: props.references }}
          oneProps={{ occurrence: 1 }}
          manyProps={{ occurrence: 2 }}
          markers={<Citation.NoteRef data-testid="note" source="beta" />}
        />
      )
    }

    async function hydrated(references?: (string | string[])[]) {
      const error = vi.spyOn(console, 'error')
      const warn = vi.spyOn(console, 'warn')
      const { hydrate } = await renderToString(<Document references={references} />)
      return async () => {
        await act(async () => {
          await hydrate()
        })
        expect(error).not.toHaveBeenCalled()
        expect(warn).not.toHaveBeenCalled()
      }
    }

    it('renders numbers and hrefs, with no back link without references', async () => {
      const hydrate = await hydrated()

      expect(one().textContent).toBe('1')
      expect(many().textContent).toBe('1–3')
      expect(byTestId('note')).toHaveAttribute('href', `#${entry('beta').id}`)
      expect(entry('beta')).toHaveAttribute('value', '2')
      expect(queryTestId('back-alpha')).toBe(null)
      expect(queryTestId('popup')).toBe(null)

      await hydrate()

      await waitFor(() => {
        expect(back('alpha')).toHaveAttribute('href', `#${one().id}`)
      })
    })

    it('renders the back links and the marker ids from references, the same after hydration', async () => {
      const hydrate = await hydrated(['alpha', ['gamma', 'alpha', 'beta'], 'beta'])
      const ids = [one().id, many().id, byTestId('note').id]
      const hrefs = ['alpha', 'beta', 'gamma'].map((id) => back(id).getAttribute('href'))

      expect(ids[0]).toMatch(/-ref-1-1$/)
      expect(ids[1]).toMatch(/-ref-1-2$/)
      expect(ids[2]).toMatch(/-ref-2-1$/)
      expect(hrefs).toEqual([`#${ids[0]}`, `#${ids[1]}`, `#${ids[1]}`])

      await hydrate()

      expect([one().id, many().id, byTestId('note').id]).toEqual(ids)
      expect(['alpha', 'beta', 'gamma'].map((id) => back(id).getAttribute('href'))).toEqual(hrefs)
    })
  })

  describe('server rendering with the popup or an id of the app', () => {
    it.each([{ how: 'hydrated' }, { how: 'rendered in the browser' }])(
      'opens from the first marker for a defaultOpen that names none, $how',
      async ({ how }) => {
        const scene = <Scene rootProps={{ defaultOpen: true }} />
        if (how === 'hydrated') {
          const { hydrate } = await renderToString(scene)
          await act(async () => {
            await hydrate()
          })
        } else {
          await render(scene)
        }
        await waitForOpen()

        expect(one()).toHaveAttribute('aria-expanded', 'true')
        expect(many()).toHaveAttribute('aria-expanded', 'false')
        expect(byTestId('title').textContent).toBe('Source 1')
      },
    )

    it('links back to the id the app gave a marker, the same after hydration', async () => {
      const { hydrate } = await renderToString(
        <Scene
          rootProps={{ references: [{ sources: 'alpha', id: 'claim' }, 'beta'] }}
          oneProps={{ id: 'claim' }}
          manyProps={{ sources: 'beta' }}
        />,
      )
      expect(one().id).toBe('claim')
      expect(back('alpha')).toHaveAttribute('href', '#claim')

      await act(async () => {
        await hydrate()
      })

      expect(one().id).toBe('claim')
      expect(back('alpha')).toHaveAttribute('href', '#claim')
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    it('brings an entry of a scroll container into view', async () => {
      const { user } = await render(
        <div data-testid="scroller" style={{ height: 120, overflow: 'auto' }}>
          <div style={{ height: 40 }} />
          <Cited markers={<span style={{ display: 'block', height: 600 }}>A long answer.</span>} />
        </div>,
      )
      await press(user, 'one')
      await waitForOpen()

      await user.click(byTestId('list-link'))
      await waitForClosed()

      expect(entry('alpha')).toHaveFocus()
      const box = byTestId('scroller').getBoundingClientRect()
      const item = entry('alpha').getBoundingClientRect()
      expect(item.top).toBeGreaterThanOrEqual(box.top - 1)
      expect(item.top).toBeLessThan(box.bottom)
    })

    it('closes only the popup of a Dialog with Escape', async () => {
      const { user } = await render(<InDialog />)
      await press(user, 'one')
      await waitForOpen()

      await user.keyboard('{Escape}')
      await waitForClosed()

      expect(byTestId('dialog')).toBeInTheDocument()
      await waitFor(() => {
        expect(one()).toHaveFocus()
      })
    })
  })
})
