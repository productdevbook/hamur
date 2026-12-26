import * as React from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { renderedAttributeNames } from '../neutral/hydration'
import {
  AutoWidth,
  Basic,
  ContentBox,
  Controlled,
  Defaults,
  EXTRA,
  FIVE_LINES,
  Hidden,
  InForm,
  LONG_LINE,
  PATHS,
  PLACEHOLDER,
  ROW,
  Required,
  Rtl,
  SCRIPTED_VALUE,
  Scripted,
  Scrolled,
  Server,
  Shadow,
  THREE_LINES,
  blur,
  byTestId,
  click,
  collectResizeObserverErrors,
  column,
  createShadowHost,
  field,
  focus,
  form,
  frames,
  height,
  inlineStyle,
  label,
  lines,
  nativeSupported,
  ported,
  readAtNextFrame,
  reasons,
  resetForm,
  settle,
  stubMeasuredPath,
  textarea,
  textareaCount,
  typeText,
  useFixtureStyles,
  values,
} from './fixtures'

const rowsHeight = (rows: number) => rows * ROW + EXTRA
const TWO_LINE_TEXT = 'the quick brown fox jumps over the lazy dog'

const ROWS_IGNORED = 'Base UI: TextareaAutosize ignores the rows attribute.'
const NOT_A_TEXTAREA = /^Base UI: TextareaAutosize rendered a <?div>? element\./i
const minRowsInvalid = (value: string, used: number) =>
  `Base UI: TextareaAutosize minRows must be an integer of at least 1, but received ${value}. The textarea uses ${used} rows instead.`
const maxRowsRaised = (max: number, min: number) =>
  `Base UI: TextareaAutosize maxRows (${max}) is less than minRows (${min}).`
const ownedStyle = (pattern: string) =>
  new RegExp(
    `^Base UI: TextareaAutosize sets ${pattern} itself, so the ${pattern} in style is overwritten\\.`,
  )
const VERTICAL =
  'Base UI: TextareaAutosize only sizes a textarea in a horizontal writing mode, and this one is vertical-rl.'

function measured(enabled = true) {
  if (enabled) {
    onTestFinished(stubMeasuredPath())
  }
}

async function expectOneWarning(run: () => Promise<unknown>, message: string | RegExp) {
  await expect(async () => {
    await run()
    await settle()
  }).toWarnDev([message])
}

describe.skipIf(!ported)('<TextareaAutosize />', () => {
  const { render, renderToString } = createRenderer()
  useFixtureStyles()

  afterEach(() => {
    if (!isJSDOM) {
      window.scrollTo(0, 0)
    }
  })

  async function mount(element: any, options?: { container?: HTMLElement }) {
    const result = await render(element, options)
    await frames(2)
    return result
  }

  describe('markup', () => {
    it('renders a textarea with no role and no aria-multiline, named by its label', async () => {
      await render(<Basic />)

      expect(textarea().tagName).toBe('TEXTAREA')
      expect(textarea()).not.toHaveAttribute('role')
      expect(textarea()).not.toHaveAttribute('aria-multiline')
      expect(screen.getByRole('textbox', { name: 'Message' })).toBe(textarea())
    })

    it('writes rows="2" for Basic', async () => {
      await render(<Basic />)

      expect(textarea()).toHaveAttribute('rows', '2')
    })

    it.each([
      {
        name: 'three lines under maxRows 2',
        props: { defaultValue: 'a\nb\nc', minRows: 1, maxRows: 2 },
        rows: '2',
      },
      { name: 'a CRLF line break', props: { defaultValue: 'a\r\nb', minRows: 1 }, rows: '2' },
      {
        name: 'five lines with no maxRows',
        props: { defaultValue: FIVE_LINES, minRows: 1, maxRows: undefined },
        rows: '5',
      },
    ])('writes rows from the initial line count for $name', async ({ props, rows }) => {
      await render(<Basic {...props} />)

      expect(textarea()).toHaveAttribute('rows', rows)
    })

    it('passes placeholder, maxLength, wrap, cols and dir through', async () => {
      await render(<Basic maxLength={140} wrap="off" cols={30} dir="auto" />)

      expect(textarea()).toHaveAttribute('placeholder', PLACEHOLDER)
      expect(textarea()).toHaveAttribute('maxlength', '140')
      expect(textarea()).toHaveAttribute('wrap', 'off')
      expect(textarea()).toHaveAttribute('cols', '30')
      expect(textarea()).toHaveAttribute('dir', 'auto')
    })

    it('logs one warning for an app rows and does not write it', async () => {
      await expectOneWarning(() => render(<Basic rows={7} />), ROWS_IGNORED)

      expect(textarea()).toHaveAttribute('rows', '2')
    })

    it('has no inline style before mount', async () => {
      const { container } = await renderToString(<Basic defaultValue={THREE_LINES} />)

      expect(container.querySelector('textarea')).not.toHaveAttribute('style')
    })
  })

  describe('field', () => {
    it('is named by Field.Label: the label is for its id and it is aria-labelledby the label', async () => {
      await render(<Basic />)

      expect(textarea().id).not.toBe('')
      expect(label()).toHaveAttribute('for', textarea().id)
      expect(textarea().getAttribute('aria-labelledby')?.split(' ')).toContain(label().id)
    })

    it('takes the name of Field.Root', async () => {
      await render(<Basic name={undefined} fieldProps={{ name: 'note' }} />)

      expect(textarea()).toHaveAttribute('name', 'note')
    })

    it('sets data-invalid and shows the valueMissing error after an empty required submit', async () => {
      const { user } = await render(<Required />)
      expect(textarea()).not.toHaveAttribute('data-invalid')

      await user.click(byTestId('submit'))

      expect(textarea()).toHaveAttribute('data-invalid')
      expect(byTestId('error-missing')).toHaveTextContent('Enter a message')
    })

    it('sets data-focused, data-dirty, data-filled and data-touched as Input does', async () => {
      await render(<Basic />)
      expect(textarea()).not.toHaveAttribute('data-focused')
      expect(textarea()).not.toHaveAttribute('data-dirty')
      expect(textarea()).not.toHaveAttribute('data-filled')
      expect(textarea()).not.toHaveAttribute('data-touched')

      await focus(textarea())
      expect(textarea()).toHaveAttribute('data-focused')
      expect(field()).toHaveAttribute('data-focused')
      await typeText(textarea(), 'hello')
      expect(textarea()).toHaveAttribute('data-dirty')
      expect(textarea()).toHaveAttribute('data-filled')
      await blur(textarea())

      expect(textarea()).toHaveAttribute('data-touched')
      expect(textarea()).not.toHaveAttribute('data-focused')
      expect(field()).toHaveAttribute('data-touched')
    })

    it('calls onValueChange with the text and reason none', async () => {
      const onValueChange = vi.fn()
      await render(<Basic onValueChange={onValueChange} />)

      await typeText(textarea(), 'one\ntwo')

      expect(values(onValueChange)).toEqual(['one\ntwo'])
      expect(reasons(onValueChange)).toEqual(['none'])
    })

    it('does not prevent Enter in a form and does not submit it', async () => {
      const { user } = await render(<InForm defaultValue="" />)
      const onSubmit = vi.fn()
      const target = form()
      target.addEventListener('submit', onSubmit)
      onTestFinished(() => target.removeEventListener('submit', onSubmit))
      const prevented: boolean[] = []
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
          prevented.push(event.defaultPrevented)
        }
      }
      document.addEventListener('keydown', onKeyDown)
      onTestFinished(() => document.removeEventListener('keydown', onKeyDown))

      await user.click(textarea())
      await user.keyboard('one{Enter}two')

      expect(prevented).toEqual([false])
      expect(onSubmit).not.toHaveBeenCalled()
      expect(textarea().value).toBe('one\ntwo')
    })

    it('logs one warning for a render of a div and renders the div as Field Control', async () => {
      await expectOneWarning(() => render(<Basic render={<div />} />), NOT_A_TEXTAREA)

      expect(byTestId('textarea').tagName).toBe('DIV')
      expect(byTestId('textarea').getAttribute('aria-labelledby')?.split(' ')).toContain(label().id)
      expect(screen.queryByRole('textbox', { name: 'Message' })).toBe(null)
    })
  })

  describe.skipIf(isJSDOM || !nativeSupported)('native path', () => {
    it('gives Basic field-sizing: content and the bounds in lh plus padding and border', async () => {
      await mount(<Basic />)

      expect(inlineStyle(textarea(), 'field-sizing')).toBe('content')
      expect(inlineStyle(textarea(), 'min-height')).toBe('calc(2lh + 18px)')
      expect(inlineStyle(textarea(), 'max-height')).toBe('calc(4lh + 18px)')
    })

    it('gives ContentBox the bounds in lh alone', async () => {
      await mount(<ContentBox />)

      expect(inlineStyle(textarea(), 'min-height')).toBe('2lh')
      expect(inlineStyle(textarea(), 'max-height')).toBe('4lh')
    })

    it('writes no bounds for Defaults, whose CSS min-height and max-height hold', async () => {
      await mount(<Defaults />)
      expect(inlineStyle(textarea(), 'min-height')).toBe('')
      expect(inlineStyle(textarea(), 'max-height')).toBe('')
      expect(height(textarea())).toBe(64)

      await typeText(textarea(), lines(10))

      expect(height(textarea())).toBe(120)
    })

    it('never writes a height', async () => {
      await mount(<Basic />)

      await typeText(textarea(), lines(3))
      expect(inlineStyle(textarea(), 'height')).toBe('')
      await typeText(textarea(), lines(6))
      await frames(2)

      expect(inlineStyle(textarea(), 'height')).toBe('')
    })

    it('rewrites max-height when maxRows changes', async () => {
      const { setProps } = await mount(<Basic />)
      expect(inlineStyle(textarea(), 'max-height')).toBe('calc(4lh + 18px)')

      await setProps({ maxRows: 6 })

      expect(inlineStyle(textarea(), 'max-height')).toBe('calc(6lh + 18px)')
    })
  })

  describe.skipIf(isJSDOM)('measured path', () => {
    it.each([
      { name: 'one line', text: 'one', expected: rowsHeight(2) },
      { name: 'two lines', text: lines(2), expected: rowsHeight(2) },
      { name: 'five lines', text: FIVE_LINES, expected: rowsHeight(4) },
    ])('gives Basic $expected px for $name', async ({ text, expected }) => {
      measured()
      await mount(<Basic />)

      await typeText(textarea(), text)

      expect(height(textarea())).toBe(expected)
      expect(inlineStyle(textarea(), 'field-sizing')).toBe('')
    })

    it('scrolls the text past maxRows', async () => {
      measured()
      await mount(<Basic />)

      await typeText(textarea(), FIVE_LINES)

      expect(textarea().scrollHeight).toBeGreaterThan(textarea().clientHeight)
    })

    it('shrinks when lines are deleted', async () => {
      measured()
      await mount(<Basic />)
      await typeText(textarea(), lines(4))
      expect(height(textarea())).toBe(rowsHeight(4))

      await typeText(textarea(), lines(3))

      expect(height(textarea())).toBe(rowsHeight(3))
    })

    it('excludes padding and border from the heights of ContentBox', async () => {
      measured()
      await mount(<ContentBox />)
      expect(inlineStyle(textarea(), 'min-height')).toBe(`${2 * ROW}px`)
      expect(inlineStyle(textarea(), 'max-height')).toBe(`${4 * ROW}px`)

      await typeText(textarea(), lines(3))

      expect(inlineStyle(textarea(), 'height')).toBe(`${3 * ROW}px`)
      expect(height(textarea())).toBe(rowsHeight(3))
    })

    it('makes an empty field as tall as its placeholder', async () => {
      measured()
      await mount(<Basic minRows={1} columnClassName="ta-narrow" />)

      expect(textarea().value).toBe('')
      expect(height(textarea())).toBe(rowsHeight(2))
    })

    it('makes a value ending in a line break one row taller', async () => {
      measured()
      await mount(<Basic />)
      await typeText(textarea(), 'one\ntwo')
      expect(height(textarea())).toBe(rowsHeight(2))

      await typeText(textarea(), 'one\ntwo\n')

      expect(height(textarea())).toBe(rowsHeight(3))
    })

    it('leaves one textarea in the document after each measurement', async () => {
      measured()
      await mount(<Basic />)
      expect(textareaCount()).toBe(1)

      await typeText(textarea(), lines(2))
      expect(textareaCount()).toBe(1)
      await typeText(textarea(), lines(3))
      expect(textareaCount()).toBe(1)
      await typeText(textarea(), '')

      expect(textareaCount()).toBe(1)
    })

    it('measures Shadow with the styles of its shadow root', async () => {
      measured()
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      await mount(<Shadow defaultValue={THREE_LINES} />, { container: shadow.container })
      const element = shadow.shadowRoot.querySelector('textarea') as HTMLTextAreaElement

      expect(height(element)).toBe(rowsHeight(3))
      expect(textareaCount(shadow.shadowRoot)).toBe(1)
      expect(textareaCount()).toBe(0)
    })
  })

  describe.skipIf(isJSDOM || !nativeSupported)('paths agree', () => {
    it.each([
      { name: 'Basic, empty', Fixture: Basic, text: '' },
      { name: 'Basic, one line', Fixture: Basic, text: 'one' },
      { name: 'Basic, three lines', Fixture: Basic, text: lines(3) },
      { name: 'Basic, eight lines', Fixture: Basic, text: lines(8) },
      { name: 'Basic, a long wrapped line', Fixture: Basic, text: LONG_LINE },
      { name: 'ContentBox, empty', Fixture: ContentBox, text: '' },
      { name: 'ContentBox, one line', Fixture: ContentBox, text: 'one' },
      { name: 'ContentBox, three lines', Fixture: ContentBox, text: lines(3) },
      { name: 'ContentBox, eight lines', Fixture: ContentBox, text: lines(8) },
      { name: 'ContentBox, a long wrapped line', Fixture: ContentBox, text: LONG_LINE },
    ])(
      'gives the native and the measured path the same height for $name',
      async ({ Fixture, text }) => {
        await mount(<Fixture defaultValue={text} suffix="-native" />)
        expect(inlineStyle(textarea('-native'), 'field-sizing')).toBe('content')
        measured()
        await mount(<Fixture defaultValue={text} suffix="-measured" />)
        expect(inlineStyle(textarea('-measured'), 'field-sizing')).toBe('')

        expect(
          Math.abs(height(textarea('-native')) - height(textarea('-measured'))),
        ).toBeLessThanOrEqual(1)
      },
    )
  })

  describe.skipIf(isJSDOM)('width probe', () => {
    it('gives AutoWidth no field-sizing, a height, and the same width after a long line', async () => {
      await mount(<AutoWidth />)
      const width = textarea().getBoundingClientRect().width

      await typeText(textarea(), LONG_LINE)
      await frames(2)

      expect(inlineStyle(textarea(), 'field-sizing')).toBe('')
      expect(inlineStyle(textarea(), 'height')).toMatch(/px$/)
      expect(textarea().getBoundingClientRect().width).toBe(width)
    })

    it.skipIf(!nativeSupported)('takes the native path for Basic', async () => {
      await mount(<Basic />)

      expect(inlineStyle(textarea(), 'field-sizing')).toBe('content')
      expect(inlineStyle(textarea(), 'height')).toBe('')
    })

    it.skipIf(!nativeSupported)(
      'writes nothing on Hidden while hidden, and probes and sizes once shown',
      async () => {
        await mount(<Hidden />)
        expect(textarea()).not.toHaveAttribute('style')

        await click(byTestId('show'))
        await frames(2)

        expect(inlineStyle(textarea(), 'field-sizing')).toBe('content')
        expect(height(textarea())).toBe(rowsHeight(2))
      },
    )
  })

  describe.skipIf(isJSDOM)('triggers', () => {
    it('sizes Controlled set to five lines after the framework flush, before the next frame', async () => {
      measured()
      await mount(<Controlled />)
      expect(height(textarea())).toBe(rowsHeight(2))

      const next = await readAtNextFrame(
        () => byTestId('five').click(),
        () => height(textarea()),
      )

      expect(next).toBe(rowsHeight(4))
    })

    it('shrinks Controlled when it is cleared', async () => {
      measured()
      await mount(<Controlled initial={FIVE_LINES} />)
      expect(height(textarea())).toBe(rowsHeight(4))

      await click(byTestId('clear'))

      expect(height(textarea())).toBe(rowsHeight(2))
    })

    it('restores the three-line height one task after the form reset', async () => {
      measured()
      await mount(<InForm />)
      expect(height(textarea())).toBe(rowsHeight(3))
      await typeText(textarea(), 'one')
      expect(height(textarea())).toBe(rowsHeight(2))

      await resetForm(form())

      expect(textarea().value).toBe(THREE_LINES)
      expect(height(textarea())).toBe(rowsHeight(3))
    })

    it('measures again in the next frame when the column narrows, with no ResizeObserver loop error', async () => {
      measured()
      const errors = collectResizeObserverErrors()
      onTestFinished(errors.stop)
      await mount(<Basic defaultValue={TWO_LINE_TEXT} />)
      const before = height(textarea())
      expect(before).toBe(rowsHeight(2))

      await act(async () => {
        column().style.width = '150px'
      })
      await frames(2)

      expect(height(textarea())).toBeGreaterThan(before)
      expect(errors.messages).toEqual([])
    })

    it('measures again on loadingdone after a font change', async () => {
      measured()
      await mount(<Basic />)
      await act(async () => {
        textarea().style.font = '32px / 48px monospace'
      })
      await frames(2)
      expect(height(textarea())).toBe(rowsHeight(2))

      await act(async () => {
        document.fonts.dispatchEvent(new Event('loadingdone'))
      })

      expect(height(textarea())).toBe(2 * 48 + EXTRA)
    })

    it('keeps the height after a scripted write until actionsRef.current.updateHeight()', async () => {
      measured()
      const actionsRef: { current: { updateHeight(): void } | null } = { current: null }
      await mount(<Scripted actionsRef={actionsRef} />)
      await click(byTestId('write'))
      await frames(2)
      expect(textarea().value).toBe(SCRIPTED_VALUE)
      expect(height(textarea())).toBe(rowsHeight(2))

      await act(async () => {
        actionsRef.current!.updateHeight()
      })

      expect(height(textarea())).toBe(rowsHeight(4))
    })

    it.skipIf(!nativeSupported)('writes nothing on updateHeight() in the native path', async () => {
      const actionsRef: { current: { updateHeight(): void } | null } = { current: null }
      await mount(<Scripted actionsRef={actionsRef} />)
      await click(byTestId('write'))
      const style = textarea().getAttribute('style')

      await act(async () => {
        actionsRef.current!.updateHeight()
      })

      expect(textarea().getAttribute('style')).toBe(style)
    })
  })

  describe.skipIf(isJSDOM)('scroll', () => {
    it.each(PATHS)(
      'leaves window.scrollY unchanged or larger when a line is typed at the bottom of the page in the $name path',
      async ({ measured: stub }) => {
        measured(stub)
        await mount(<Scrolled defaultValue={lines(2)} />)
        window.scrollTo(0, document.documentElement.scrollHeight)
        const before = window.scrollY
        expect(before).toBeGreaterThan(0)

        await typeText(textarea(), lines(3))

        expect(height(textarea())).toBe(rowsHeight(3))
        expect(window.scrollY).toBeGreaterThanOrEqual(before)
      },
    )

    it.each(PATHS)(
      'leaves the scrolling div’s scrollTop unchanged when the first line is typed in the $name path',
      async ({ measured: stub }) => {
        measured(stub)
        await mount(<Scrolled inBox defaultValue={lines(2)} />)
        const box = byTestId('box')
        await act(async () => {
          box.scrollTop = box.scrollHeight
        })
        const before = box.scrollTop
        expect(before).toBe(box.scrollHeight - box.clientHeight)

        await typeText(textarea(), `line 0\n${lines(2)}`, 'line 0\n'.length)

        expect(height(textarea())).toBe(rowsHeight(3))
        expect(box.scrollTop).toBe(before)
      },
    )
  })

  describe.skipIf(isJSDOM)('caret in view', () => {
    it.each(PATHS)(
      'keeps the caret’s line in the viewport after Enter on the last line at the bottom of the page in the $name path',
      async ({ measured: stub }) => {
        measured(stub)
        const { userEvent: browserUser } = await import('vitest/browser')
        await mount(<Scrolled defaultValue={lines(2)} />)
        await focus(textarea())
        await act(async () => {
          textarea().setSelectionRange(textarea().value.length, textarea().value.length)
        })
        window.scrollTo(0, document.documentElement.scrollHeight)

        await act(async () => browserUser.keyboard('{Enter}line 3'))
        await frames(2)

        expect(textarea().value).toBe(lines(3))
        expect(textarea().getBoundingClientRect().bottom - EXTRA / 2 - ROW / 2).toBeLessThanOrEqual(
          window.innerHeight,
        )
      },
    )
  })

  describe.skipIf(isJSDOM)('zoom', () => {
    it.each([
      {
        name: 'zoom 1.25 in the native path',
        measured: false,
        props: { columnStyle: { zoom: '1.25' } },
      },
      {
        name: 'zoom 1.25 in the measured path',
        measured: true,
        props: { columnStyle: { zoom: '1.25' } },
      },
      {
        name: '15 px text at line-height 1.15 in the native path',
        measured: false,
        props: { classes: ['ta-small-text'] },
      },
      {
        name: '15 px text at line-height 1.15 in the measured path',
        measured: true,
        props: { classes: ['ta-small-text'] },
      },
    ])('fits the text below maxRows with $name', async ({ measured: stub, props }) => {
      measured(stub)
      await mount(<Basic {...props} />)

      await typeText(textarea(), lines(3))
      await frames(2)

      expect(textarea().scrollHeight).toBeLessThanOrEqual(textarea().clientHeight)
    })
  })

  describe.skipIf(isJSDOM)('rtl', () => {
    it('gives Rtl the height Basic has for the same number of lines', async () => {
      measured()
      await mount(
        <React.Fragment>
          <Basic defaultValue={THREE_LINES} />
          <Rtl suffix="-rtl" />
        </React.Fragment>,
      )

      expect(height(textarea('-rtl'))).toBe(rowsHeight(3))
      expect(height(textarea('-rtl'))).toBe(height(textarea()))
    })
  })

  describe.skipIf(isJSDOM)('overflow', () => {
    it.each(PATHS)('never writes overflow in the $name path', async ({ measured: stub }) => {
      measured(stub)
      await mount(<Basic />)

      await typeText(textarea(), 'one')
      expect(textarea().style.overflow).toBe('')
      await typeText(textarea(), lines(6))
      await frames(2)

      expect(textarea().style.overflow).toBe('')
      expect(textarea().style.overflowX).toBe('')
      expect(textarea().style.overflowY).toBe('')
    })
  })

  describe.skipIf(isJSDOM)('height callback', () => {
    it.each(PATHS)(
      'calls onHeightChange once with the first height after mount and once per change in the $name path',
      async ({ measured: stub }) => {
        measured(stub)
        const onHeightChange = vi.fn()
        await mount(<Controlled onHeightChange={onHeightChange} />)
        await frames(2)
        expect(values(onHeightChange)).toEqual([rowsHeight(2)])

        await click(byTestId('five'))
        await frames(2)
        expect(values(onHeightChange)).toEqual([rowsHeight(2), rowsHeight(4)])
        await click(byTestId('clear'))
        await frames(2)

        expect(values(onHeightChange)).toEqual([rowsHeight(2), rowsHeight(4), rowsHeight(2)])
      },
    )

    it.each(PATHS)(
      'never calls onHeightChange with 0 for Hidden in the $name path',
      async ({ measured: stub }) => {
        measured(stub)
        const onHeightChange = vi.fn()
        await mount(<Hidden onHeightChange={onHeightChange} />)
        await frames(2)
        expect(onHeightChange).not.toHaveBeenCalled()

        await click(byTestId('show'))
        await frames(2)

        expect(values(onHeightChange)).toEqual([rowsHeight(2)])
      },
    )

    it.each(PATHS)(
      'calls onHeightChange with the border-box height of ContentBox in the $name path',
      async ({ measured: stub }) => {
        measured(stub)
        const onHeightChange = vi.fn()
        await mount(<ContentBox onHeightChange={onHeightChange} />)

        await typeText(textarea(), lines(3))
        await frames(2)

        expect(values(onHeightChange).at(-1)).toBe(rowsHeight(3))
        expect(values(onHeightChange).at(-1)).toBe(height(textarea()))
      },
    )
  })

  describe('dev checks', () => {
    it.each([
      { name: 'minRows={0}', props: { minRows: 0 }, message: minRowsInvalid('0', 1) },
      { name: 'minRows={1.5}', props: { minRows: 1.5 }, message: minRowsInvalid('1.5', 1) },
      {
        name: 'maxRows below minRows',
        props: { minRows: 3, maxRows: 2 },
        message: maxRowsRaised(2, 3),
      },
      {
        name: 'style={{ height: 10 }}',
        props: { style: { height: 10 } },
        message: ownedStyle('height'),
      },
      {
        name: 'style={{ maxHeight: 10 }} with maxRows set',
        props: { style: { maxHeight: 10 }, maxRows: 4 },
        message: ownedStyle('(?:max-height|maxHeight)'),
      },
    ])('logs one warning for $name', async ({ props, message }) => {
      await expectOneWarning(() => render(<Basic {...props} />), message)
    })

    it('logs no warning for style={{ maxHeight: 10 }} without maxRows', async () => {
      await expect(async () => {
        await render(<Basic style={{ maxHeight: 10 }} maxRows={undefined} />)
        await settle()
      }).not.toWarnDev()
    })

    it.skipIf(isJSDOM)(
      'logs one warning for writing-mode: vertical-rl and writes no style',
      async () => {
        await expectOneWarning(async () => {
          await render(<Basic classes={['ta-vertical']} />)
          await frames(2)
        }, VERTICAL)

        expect(textarea()).not.toHaveAttribute('style')
      },
    )
  })

  describe('server', () => {
    it('renders the textarea with rows and no style', async () => {
      const { container } = await renderToString(<Server />)
      const element = container.querySelector('textarea') as HTMLTextAreaElement

      expect(element).toHaveAttribute('rows', '3')
      expect(element).not.toHaveAttribute('style')
      expect(element).toHaveAttribute('name', 'message')
      expect(element).toHaveAttribute('placeholder', PLACEHOLDER)
      expect(element.value).toBe(THREE_LINES)

      const draft = '\nSecond line'
      const { container: form, hydrate } = await renderToString(<Basic defaultValue={draft} />)
      expect(form.querySelector('textarea')!.value).toBe(draft)
      await act(async () => {
        await hydrate()
      })
      expect(form.querySelector('textarea')!.value).toBe(draft)
    })

    it('hydrates with no warning or error and keeps every attribute the server rendered', async () => {
      const { container, hydrate } = await renderToString(<Server />)
      const server = container.querySelector('textarea') as HTMLTextAreaElement
      const serverAttributes = renderedAttributeNames(server).map((name) => [
        name,
        server.getAttribute(name),
      ])

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(serverAttributes.map(([name]) => [name, textarea().getAttribute(name!)])).toEqual(
        serverAttributes,
      )
      expect(textarea()).toHaveAttribute('rows', '3')
    })
  })
})
