// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { loadSaveBar, renderForm, renderSaveBar } from '../save-bar-fixture'

const PROFILE =
  '<form id="profile"><input name="first" value="Ada"><input name="last" value="L"></form>'
const TWO = `${PROFILE}<form id="address"><input name="city" value="London" required></form>`
const ONE = { html: PROFILE, options: { forms: ['profile'] } }
const BOTH = { html: TWO, options: { forms: ['profile', 'address'] } }

function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

describe('saveBarPrimitive', () => {
  let loaded: Awaited<ReturnType<typeof loadSaveBar>>
  beforeAll(async () => {
    loaded = await loadSaveBar(loadKernel)
  })

  const unmounts: (() => void)[] = []
  let warnings: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    vi.useFakeTimers()
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
  const render = async (given: Parameters<typeof renderSaveBar>[1] = {}) => {
    const rendered = renderSaveBar(loaded, given)
    unmounts.push(rendered.unmount)
    await pass()
    return rendered
  }
  // Firefox submits the form for a dispatched submit event too.
  const stayOnPage = (form: HTMLFormElement) => form.setAttribute('action', 'javascript:void 0')
  type Rendered = Awaited<ReturnType<typeof render>>
  const isShown = ({ bar }: Rendered) =>
    !bar.hasAttribute('inert') && !bar.hasAttribute('data-hidden')
  const addForm = (
    form: HTMLFormElement,
    options: Record<string, unknown>,
    fields: Parameters<typeof renderForm>[3],
  ) => {
    const rendered = renderForm(loaded, form, options, fields)
    unmounts.push(rendered.unmount)
    return rendered
  }
  const leave = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }
  const pressSave = (options: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: 's',
      code: 'KeyS',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
      ...options,
    })
    ;(document.activeElement ?? document.body).dispatchEvent(event)
    return event.defaultPrevented
  }
  const reset = async (form: HTMLFormElement) => {
    form.reset()
    await pass(5)
  }

  describe('dirty', () => {
    it('shows the Bar for a change and hides it when the value is typed back', async () => {
      const onDirtyChange = vi.fn()
      const rendered = await render({ ...ONE, options: { ...ONE.options, onDirtyChange } })
      expect(isShown(rendered)).toBe(false)
      expect(rendered.bar.getAttribute('role')).toBe('region')
      expect(rendered.bar.getAttribute('aria-label')).toBe('Unsaved changes')
      rendered.type('first', 'Grace')
      expect(isShown(rendered)).toBe(true)
      for (const part of [rendered.bar, rendered.save, rendered.discard]) {
        expect(part.hasAttribute('data-dirty')).toBe(true)
      }
      rendered.type('first', 'Ada')
      expect(isShown(rendered)).toBe(false)
      expect(onDirtyChange.mock.calls.map(([dirty, { reason }]) => [dirty, reason])).toEqual([
        [true, 'input-change'],
        [false, 'input-change'],
      ])
    })

    it('counts the changes of every form and ignores a form it was not given', async () => {
      const rendered = await render({
        html: `${TWO}<form><input name="search"></form>`,
        options: BOTH.options,
      })
      rendered.type('search', 'x')
      expect(isShown(rendered)).toBe(false)
      rendered.type('first', 'G')
      rendered.type('city', 'Paris')
      rendered.type('first', 'Ada')
      expect(isShown(rendered)).toBe(true)
      rendered.type('city', 'London')
      expect(isShown(rendered)).toBe(false)
    })

    it('counts a control outside its form, and a form given as an element', async () => {
      const form = document.createElement('form')
      form.id = 'far'
      document.body.append(form)
      const rendered = await render({
        html: '<input name="note" form="far">',
        options: { forms: [null, form] },
      })
      rendered.type('note', 'x')
      expect(isShown(rendered)).toBe(true)
    })

    it('counts text typed before it was mounted', async () => {
      const page = document.createElement('div')
      page.innerHTML = PROFILE
      document.body.append(page)
      page.querySelector('input')!.value = 'Typed'
      const rendered = await render({ options: ONE.options })
      expect(isShown(rendered)).toBe(true)
      page.remove()
    })

    it('does not count a value a renderer wrote with no attribute, unless it hydrates', async () => {
      const page = document.createElement('div')
      page.innerHTML = '<form id="profile"><input name="first"></form>'
      document.body.append(page)
      page.querySelector('input')!.value = 'Written'
      expect(isShown(await render({ options: ONE.options }))).toBe(false)
      const hydrated = await render({ options: { ...ONE.options, hydrating: true } })
      expect(isShown(hydrated)).toBe(true)
      page.remove()
    })

    it('takes the `dirty` of the app beside the forms', async () => {
      const rendered = await render(ONE)
      rendered.update({ dirty: true })
      await pass()
      expect(isShown(rendered)).toBe(true)
      rendered.type('first', 'G')
      rendered.update({ dirty: false })
      await pass()
      expect(isShown(rendered)).toBe(true)
      rendered.type('first', 'Ada')
      expect(isShown(rendered)).toBe(false)
    })

    it('finds a form that is rendered later', async () => {
      const rendered = await render({ options: ONE.options })
      expect(warnings.mock.calls.flat().join()).toContain('names "profile"')
      rendered.page.innerHTML = PROFILE
      rendered.field('last').focus()
      rendered.type('first', 'G')
      expect(isShown(rendered)).toBe(true)
    })

    it('sees a value a script wrote with `check`, and makes it the baseline with `commit`', async () => {
      const rendered = await render(BOTH)
      rendered.field('first').value = 'Script'
      rendered.field('city').value = 'Script'
      expect(isShown(rendered)).toBe(false)
      expect(rendered.api.isDirty()).toBe(true)
      rendered.api.check()
      expect(isShown(rendered)).toBe(true)
      rendered.api.commit('profile')
      expect(isShown(rendered)).toBe(true)
      rendered.api.commit(rendered.form('address'))
      expect(isShown(rendered)).toBe(false)
      rendered.type('first', 'Ada')
      expect(isShown(rendered)).toBe(true)
    })

    it('keeps its baseline over a StrictMode remount', async () => {
      const rendered = await render(ONE)
      rendered.type('first', 'G')
      rendered.rebind()
      await pass()
      expect(isShown(rendered)).toBe(true)
      rendered.type('first', 'Ada')
      expect(isShown(rendered)).toBe(false)
    })
  })

  describe('saveAction', () => {
    it('sends the values of every form in one call and takes them as the baseline', async () => {
      const run = deferred()
      const saveAction = vi.fn((_: object, __: { reason: string }) => run.promise)
      const rendered = await render({ ...BOTH, options: { ...BOTH.options, saveAction } })
      rendered.type('first', 'Grace')
      rendered.save.focus()
      rendered.save.click()
      rendered.save.click()
      expect(saveAction).toHaveBeenCalledTimes(1)
      expect(saveAction.mock.calls[0][0]).toEqual({ first: 'Grace', last: 'L', city: 'London' })
      expect(saveAction.mock.calls[0][1].reason).toBe('submit-press')
      for (const button of [rendered.save, rendered.discard]) {
        expect(button.getAttribute('aria-disabled')).toBe('true')
        expect(button.hasAttribute('data-pending')).toBe(true)
        expect(button.hasAttribute('disabled')).toBe(false)
      }
      expect(document.activeElement).toBe(rendered.save)
      run.resolve()
      await pass()
      expect(isShown(rendered)).toBe(false)
      expect(rendered.field('first').defaultValue).toBe('Grace')
      rendered.type('first', 'Ada')
      expect(isShown(rendered)).toBe(true)
    })

    it('keeps an edit made while the save ran', async () => {
      const run = deferred()
      const rendered = await render({
        ...ONE,
        options: { ...ONE.options, saveAction: () => run.promise },
      })
      rendered.type('first', 'Grace')
      const saved = rendered.api.save()
      rendered.type('last', 'H')
      run.resolve()
      await pass()
      await expect(saved).resolves.toBe(false)
      expect(rendered.status.textContent).not.toBe('Changes saved')
      expect(isShown(rendered)).toBe(true)
      expect(rendered.field('last').value).toBe('H')
      expect(rendered.bar.hasAttribute('data-pending')).toBe(false)
      rendered.type('last', 'L')
      expect(isShown(rendered)).toBe(false)
    })

    it('keeps the changes after a rejection and reports it', async () => {
      const onActionError = vi.fn()
      const error = new Error('offline')
      const rendered = await render({
        ...ONE,
        options: { ...ONE.options, onActionError, saveAction: () => Promise.reject(error) },
      })
      rendered.type('first', 'Grace')
      const saved = rendered.api.save()
      await pass()
      await expect(saved).resolves.toBe(false)
      expect(onActionError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
      expect(isShown(rendered)).toBe(true)
      expect(rendered.save.hasAttribute('data-failed')).toBe(true)
      rendered.type('last', 'H')
      expect(rendered.save.hasAttribute('data-failed')).toBe(false)
    })

    it('reports a rejection to the page without `onActionError`', async () => {
      const report = vi.fn()
      vi.stubGlobal('reportError', report)
      const error = new Error('offline')
      const rendered = await render({
        ...ONE,
        options: {
          ...ONE.options,
          saveAction() {
            throw error
          },
        },
      })
      rendered.type('first', 'Grace')
      rendered.save.click()
      await pass()
      expect(report).toHaveBeenCalledWith(error)
    })

    it('gives returned errors to the Forms that have the fields and focuses the first', async () => {
      const rendered = await render({
        ...BOTH,
        options: {
          ...BOTH.options,
          saveAction: async () => ({ errors: { city: 'Unknown', last: 'Taken' } }),
        },
      })
      addForm(rendered.form('profile'), {}, [{ name: 'first' }, { name: 'last' }])
      addForm(rendered.form('address'), {}, [{ name: 'city' }])
      const focused: string[] = []
      rendered.type('city', 'Atlantis')
      rendered.save.focus()
      document.addEventListener('focusin', (event) => {
        focused.push((event.target as HTMLInputElement).name)
      })
      const saved = rendered.api.save()
      await pass(100)
      await expect(saved).resolves.toBe(false)
      expect(focused).toEqual(['last'])
      expect(isShown(rendered)).toBe(true)
      expect(rendered.bar.hasAttribute('data-failed')).toBe(true)
      expect(rendered.bar.hasAttribute('data-pending')).toBe(false)
    })

    it('saves on Enter in a form instead of leaving the page', async () => {
      const saveAction = vi.fn()
      const rendered = await render({ ...ONE, options: { ...ONE.options, saveAction } })
      rendered.type('first', 'Grace')
      const event = new Event('submit', { bubbles: true, cancelable: true })
      rendered.form('profile').dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
      expect(saveAction).toHaveBeenCalledTimes(1)
    })

    it('aborts the signal when it is unmounted', async () => {
      let signal: AbortSignal | undefined
      const rendered = await render({
        ...ONE,
        options: {
          ...ONE.options,
          saveAction(_: object, details: { signal: AbortSignal }) {
            signal = details.signal
            return new Promise(() => {})
          },
        },
      })
      rendered.type('first', 'Grace')
      rendered.save.click()
      expect(signal!.aborted).toBe(false)
      rendered.unmount()
      await pass()
      expect(signal!.aborted).toBe(true)
    })
  })

  describe('the submits of the forms', () => {
    it('submits only the forms with changes and stays pending until each is saved', async () => {
      const first = deferred()
      const second = deferred()
      const rendered = await render(BOTH)
      const profile = vi.fn(() => first.promise)
      const address = vi.fn(() => second.promise)
      addForm(rendered.form('profile'), { submitAction: profile }, [{ name: 'first' }])
      addForm(rendered.form('address'), { submitAction: address }, [{ name: 'city' }])
      rendered.type('first', 'Grace')
      rendered.save.click()
      await pass()
      expect(profile).toHaveBeenCalledTimes(1)
      expect(address).not.toHaveBeenCalled()
      first.resolve()
      await pass()
      expect(isShown(rendered)).toBe(false)
      rendered.type('first', 'Joan')
      rendered.type('city', 'Paris')
      rendered.save.click()
      await pass()
      expect(profile).toHaveBeenCalledTimes(2)
      expect(address).toHaveBeenCalledTimes(1)
      expect(rendered.bar.hasAttribute('data-pending')).toBe(true)
      second.resolve()
      await pass()
      expect(isShown(rendered)).toBe(false)
    })

    it('keeps the form that failed and saves the other, with one move of focus', async () => {
      const slow = deferred()
      const rendered = await render(BOTH)
      const profile = vi.fn(async () => {
        await slow.promise
        return { errors: { last: 'Taken' } }
      })
      const address = vi.fn(async () => ({ errors: { city: 'Unknown' } }))
      addForm(rendered.form('profile'), { submitAction: profile }, [
        { name: 'first' },
        { name: 'last' },
      ])
      addForm(rendered.form('address'), { submitAction: address }, [{ name: 'city' }])
      rendered.type('first', 'Grace')
      rendered.type('city', 'Atlantis')
      rendered.save.focus()
      const focused: string[] = []
      document.addEventListener('focusin', (event) => {
        focused.push((event.target as HTMLInputElement).name)
      })
      const saved = rendered.api.save()
      await pass(50)
      expect(focused).toEqual([])
      expect(rendered.bar.hasAttribute('data-pending')).toBe(true)
      slow.resolve()
      await pass(100)
      await expect(saved).resolves.toBe(false)
      expect(focused).toEqual(['last'])
      expect(rendered.bar.hasAttribute('data-failed')).toBe(true)

      address.mockResolvedValueOnce(undefined as never)
      void rendered.api.save()
      await pass(100)
      expect(rendered.field('city').defaultValue).toBe('Atlantis')
      expect(isShown(rendered)).toBe(true)
      expect(rendered.api.isDirty()).toBe(true)
      await reset(rendered.form('profile'))
      expect(isShown(rendered)).toBe(false)
    })

    it('clears the returned errors of rows that moved since, on a reset', async () => {
      const rendered = await render(ONE)
      const submitAction = async () => ({ errors: { last: 'Taken' } })
      const form = addForm(rendered.form('profile'), { submitAction }, [
        { name: 'first' },
        { name: 'last' },
      ])
      rendered.type('last', 'Hopper')
      await expect(rendered.api.save()).resolves.toBe(false)
      form.api.moveErrors(() => ({ first: 'Taken' }))
      expect(form.errors()).toEqual({ first: 'Taken' })
      await reset(rendered.form('profile'))
      expect(form.errors()).toEqual({})
    })

    it('stays one save when the first form answers at once', async () => {
      const slow = deferred()
      const rendered = await render(BOTH)
      addForm(rendered.form('profile'), { submitAction: () => {} }, [{ name: 'first' }])
      addForm(rendered.form('address'), { submitAction: () => slow.promise }, [{ name: 'city' }])
      rendered.type('first', 'Grace')
      rendered.type('city', 'Paris')
      const done = vi.fn()
      void rendered.api.save().then(done)
      await pass()
      expect(done).not.toHaveBeenCalled()
      expect(rendered.bar.hasAttribute('data-pending')).toBe(true)
      expect(rendered.status.textContent).not.toBe('Changes saved')
      slow.resolve()
      await pass()
      expect(done.mock.calls).toEqual([[true]])
      expect(rendered.status.textContent).toBe('Changes saved')
    })

    it('keeps a control its Form did not send unsaved', async () => {
      const rendered = await render(ONE)
      addForm(rendered.form('profile'), { submitAction: () => {} }, [{ name: 'first' }])
      rendered.type('first', 'Grace')
      rendered.type('last', 'H')
      await expect(rendered.api.save()).resolves.toBe(false)
      expect(isShown(rendered)).toBe(true)
      await reset(rendered.form('profile'))
      expect(rendered.field('first').value).toBe('Grace')
      expect(rendered.field('last').value).toBe('L')
      expect(isShown(rendered)).toBe(false)
    })

    it('follows a Form the user submits, and leaves its focus to it', async () => {
      const run = deferred()
      const rendered = await render(ONE)
      addForm(rendered.form('profile'), { submitAction: () => run.promise }, [{ name: 'first' }])
      rendered.type('first', 'Grace')
      rendered.form('profile').requestSubmit()
      await pass()
      expect(rendered.save.getAttribute('aria-disabled')).toBe('true')
      run.resolve()
      await pass()
      expect(isShown(rendered)).toBe(false)
    })

    it('waits for `commit` after a submit it cannot follow', async () => {
      const rendered = await render(ONE)
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      rendered.form('profile').addEventListener('submit', onSubmit)
      rendered.type('first', 'Grace')
      await expect(rendered.api.save()).resolves.toBe(false)
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(isShown(rendered)).toBe(true)
      expect(rendered.bar.hasAttribute('data-pending')).toBe(false)
      rendered.api.commit()
      expect(isShown(rendered)).toBe(false)
      expect(rendered.status.textContent).toBe('Changes saved')
    })
  })

  describe('validation', () => {
    it('sends nothing while a form is invalid and focuses the first invalid field of all', async () => {
      const saveAction = vi.fn()
      const rendered = await render({ ...BOTH, options: { ...BOTH.options, saveAction } })
      addForm(rendered.form('profile'), {}, [
        { name: 'first' },
        { name: 'last', isInvalid: (value) => value === '' },
      ])
      rendered.type('city', '')
      rendered.type('last', '')
      rendered.save.focus()
      rendered.save.click()
      expect(saveAction).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(rendered.field('last'))
      expect(rendered.save.hasAttribute('data-failed')).toBe(true)
      expect(rendered.save.hasAttribute('data-pending')).toBe(false)

      rendered.type('last', 'L')
      const report = vi.spyOn(rendered.field('city'), 'reportValidity')
      rendered.save.click()
      expect(report).toHaveBeenCalledTimes(1)
      rendered.type('city', 'Paris')
      rendered.save.click()
      expect(saveAction).toHaveBeenCalledTimes(1)
    })

    it('leaves a plain form with `novalidate` to its handler', async () => {
      const saveAction = vi.fn()
      const rendered = await render({ ...BOTH, options: { ...BOTH.options, saveAction } })
      rendered.form('address').noValidate = true
      rendered.type('city', '')
      rendered.save.click()
      expect(saveAction).toHaveBeenCalledTimes(1)
    })
  })

  describe('discard', () => {
    it('resets the forms with changes, then tells the app', async () => {
      const onDiscard = vi.fn()
      const onDirtyChange = vi.fn()
      const rendered = await render({
        ...BOTH,
        options: { ...BOTH.options, onDiscard, onDirtyChange },
      })
      const resets = vi.fn()
      document.addEventListener('reset', resets, { once: true })
      rendered.type('first', 'Grace')
      onDiscard.mockImplementation(() => expect(rendered.field('first').value).toBe('Ada'))
      rendered.discard.click()
      expect(onDiscard).not.toHaveBeenCalled()
      await pass(5)
      expect(onDiscard).toHaveBeenCalledTimes(1)
      expect(onDiscard.mock.calls[0][0].reason).toBe('cancel-press')
      expect(resets).toHaveBeenCalledTimes(1)
      expect(rendered.field('first').value).toBe('Ada')
      expect(isShown(rendered)).toBe(false)
      expect(onDirtyChange.mock.lastCall![1].reason).toBe('cancel-press')
    })

    it('puts back the saved value after the renderer wrote its own default again', async () => {
      const rendered = await render({ ...ONE, options: { ...ONE.options, saveAction: () => {} } })
      rendered.type('first', 'Grace')
      rendered.save.click()
      await pass()
      rendered.field('first').defaultValue = 'Ada'
      rendered.type('first', 'Joan')
      await reset(rendered.form('profile'))
      expect(rendered.field('first').value).toBe('Grace')
      expect(isShown(rendered)).toBe(false)
    })

    it('puts back checkboxes and the options of a select', async () => {
      const rendered = await render({
        html:
          '<form id="profile"><input type="checkbox" name="news" value="a" checked>' +
          '<input type="checkbox" name="news" value="b"><select name="role" multiple>' +
          '<option selected>one</option><option>two</option></select></form>',
        options: { ...ONE.options, saveAction: () => {} },
      })
      const [a, b] = Array.from(document.querySelectorAll<HTMLInputElement>('[name="news"]'))
      const [one, two] = Array.from(document.querySelectorAll('option'))
      b.click()
      two.selected = true
      rendered.save.click()
      await pass()
      expect(isShown(rendered)).toBe(false)
      a.click()
      one.selected = false
      expect(isShown(rendered)).toBe(true)
      await reset(rendered.form('profile'))
      expect([a.checked, b.checked, one.selected, two.selected]).toEqual([true, true, true, true])
      expect(isShown(rendered)).toBe(false)
    })

    it('changes nothing when the reset is prevented, or while a save runs', async () => {
      const onDiscard = vi.fn()
      const rendered = await render({
        ...ONE,
        options: { ...ONE.options, onDiscard, saveAction: () => new Promise(() => {}) },
      })
      rendered.form('profile').addEventListener('reset', (event) => event.preventDefault(), {
        once: true,
      })
      rendered.type('first', 'Grace')
      await reset(rendered.form('profile'))
      expect(rendered.field('first').value).toBe('Grace')
      expect(isShown(rendered)).toBe(true)
      rendered.save.click()
      rendered.discard.click()
      await pass()
      expect(onDiscard).not.toHaveBeenCalled()
      expect(rendered.field('first').value).toBe('Grace')
    })
  })

  describe('what a reset cannot do alone', () => {
    it('does not call `onDiscard` when one of the resets is refused', async () => {
      const onDiscard = vi.fn()
      const rendered = await render({ ...BOTH, options: { ...BOTH.options, onDiscard } })
      const refuse = (event: Event) => event.preventDefault()
      rendered.form('address').addEventListener('reset', refuse)
      rendered.type('first', 'Grace')
      rendered.type('city', 'Paris')
      rendered.discard.click()
      await pass(5)
      expect(rendered.field('first').value).toBe('Ada')
      expect(rendered.field('city').value).toBe('Paris')
      expect(isShown(rendered)).toBe(true)
      expect(onDiscard).not.toHaveBeenCalled()
      rendered.form('address').removeEventListener('reset', refuse)
      rendered.discard.click()
      await pass(5)
      expect(isShown(rendered)).toBe(false)
      expect(onDiscard).toHaveBeenCalledTimes(1)
    })

    it('takes a field that was added, removed or mounted again as it is after a discard', async () => {
      const onDiscard = vi.fn()
      const rendered = await render({ ...ONE, options: { ...ONE.options, onDiscard } })
      rendered.field('last').remove()
      const added = document.createElement('input')
      added.name = 'nick'
      rendered.form('profile').append(added)
      rendered.type('nick', 'Al')
      expect(isShown(rendered)).toBe(true)
      onDiscard.mockImplementation(() => {
        const mounted = document.createElement('input')
        mounted.name = 'last'
        mounted.defaultValue = 'New'
        rendered.form('profile').append(mounted)
      })
      rendered.discard.click()
      await pass(5)
      expect(isShown(rendered)).toBe(false)
      rendered.type('last', 'Newer')
      expect(isShown(rendered)).toBe(true)
      rendered.type('last', 'New')
      expect(isShown(rendered)).toBe(false)
    })

    it('puts back the option that was saved after the options changed their order', async () => {
      const options = (...values: string[]) =>
        values.map((value) => `<option value="${value}">${value}</option>`).join('')
      const rendered = await render({
        html: `<form id="profile"><select name="role">${options('a', 'b', 'c')}</select></form>`,
        options: { ...ONE.options, saveAction: () => {} },
      })
      const select = document.querySelector('select')!
      const choose = (value: string) => {
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
      }
      choose('b')
      rendered.save.click()
      await pass()
      select.innerHTML = options('c', 'a', 'b')
      choose('a')
      await reset(rendered.form('profile'))
      expect(select.value).toBe('b')
      expect(isShown(rendered)).toBe(false)

      select.innerHTML = options('c', 'a')
      choose('a')
      await reset(rendered.form('profile'))
      expect(select.value).toBe('')
      expect(isShown(rendered)).toBe(false)
    })

    it('keeps what was typed right after the reset', async () => {
      const rendered = await render({ ...ONE, options: { ...ONE.options, saveAction: () => {} } })
      rendered.type('first', 'Grace')
      rendered.save.click()
      await pass()
      rendered.type('first', 'Joan')
      rendered.form('profile').reset()
      rendered.type('first', 'Next')
      await pass(5)
      expect(rendered.field('first').value).toBe('Next')
      expect(isShown(rendered)).toBe(true)
    })
  })

  describe('prop: guard', () => {
    it('asks again after the navigation a submit started', async () => {
      const rendered = await render(ONE)
      stayOnPage(rendered.form('profile'))
      rendered.type('first', 'Grace')
      const event = new Event('submit', { bubbles: true, cancelable: true })
      rendered.form('profile').dispatchEvent(event)
      expect(leave()).toBe(false)
      expect(leave()).toBe(true)
    })

    it('asks before the page is left, only with unsaved changes', async () => {
      const rendered = await render(ONE)
      expect(leave()).toBe(false)
      rendered.type('first', 'Grace')
      expect(leave()).toBe(true)
      rendered.update({ guard: false })
      await pass()
      expect(leave()).toBe(false)
      rendered.update({ guard: true })
      await pass()
      expect(leave()).toBe(true)
      rendered.type('first', 'Ada')
      expect(leave()).toBe(false)
    })

    it('lets a submit of the form itself leave, unless another form has changes', async () => {
      const rendered = await render(BOTH)
      stayOnPage(rendered.form('profile'))
      const submit = () =>
        rendered
          .form('profile')
          .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      rendered.type('first', 'Grace')
      expect(leave()).toBe(true)
      submit()
      expect(leave()).toBe(false)
      rendered.type('city', 'Paris')
      submit()
      expect(leave()).toBe(true)
    })
  })

  describe('prop: hotkey', () => {
    it('saves with Mod+S from a field, and takes it with nothing to save', async () => {
      const saveAction = vi.fn()
      const rendered = await render({ ...ONE, options: { ...ONE.options, saveAction } })
      rendered.field('first').focus()
      expect(pressSave()).toBe(true)
      expect(saveAction).not.toHaveBeenCalled()
      expect(rendered.save.hasAttribute('aria-keyshortcuts')).toBe(false)
      rendered.type('first', 'Grace')
      expect(rendered.save.getAttribute('aria-keyshortcuts')).toBe('Control+S')
      expect(pressSave()).toBe(true)
      expect(saveAction).toHaveBeenCalledTimes(1)
    })

    it('leaves the key alone with `false`', async () => {
      const saveAction = vi.fn()
      const rendered = await render({
        ...ONE,
        options: { ...ONE.options, saveAction, hotkey: false },
      })
      rendered.type('first', 'Grace')
      expect(pressSave()).toBe(false)
      expect(saveAction).not.toHaveBeenCalled()
    })
  })

  describe('focus', () => {
    it('returns to the last field before the Bar is inert', async () => {
      const rendered = await render({ ...ONE, options: { ...ONE.options, saveAction: () => {} } })
      rendered.type('last', 'H')
      rendered.save.focus()
      expect(document.activeElement).toBe(rendered.save)
      const wasInert: boolean[] = []
      rendered.field('last').addEventListener('focus', () => {
        wasInert.push(rendered.bar.hasAttribute('inert'))
      })
      rendered.save.click()
      await pass()
      expect(document.activeElement).toBe(rendered.field('last'))
      expect(wasInert).toEqual([false])
    })

    it('goes to the first field when the last one is gone, else to the form', async () => {
      const rendered = await render({ ...ONE, options: { ...ONE.options, dirty: true } })
      expect(isShown(rendered)).toBe(true)
      rendered.save.focus()
      rendered.update({ dirty: false })
      await pass()
      expect(document.activeElement).toBe(rendered.field('first'))
      rendered.update({ dirty: true })
      await pass()
      rendered.save.focus()
      rendered.form('profile').innerHTML = ''
      rendered.api.commit()
      rendered.update({ dirty: false })
      await pass()
      expect(document.activeElement).toBe(rendered.form('profile'))
    })

    it('leaves focus that is not in the Bar', async () => {
      const rendered = await render(ONE)
      rendered.type('first', 'Grace')
      rendered.field('last').focus()
      rendered.api.commit()
      expect(isShown(rendered)).toBe(false)
      expect(document.activeElement).toBe(rendered.field('last'))
    })
  })

  describe('the Status', () => {
    it('says unsaved changes once, a second after the last input', async () => {
      const rendered = await render(ONE)
      expect(rendered.status.getAttribute('role')).toBe('status')
      rendered.type('first', 'G')
      await pass(900)
      rendered.type('first', 'Gr')
      await pass(900)
      expect(rendered.status.textContent).toBe('')
      await pass(100)
      expect(rendered.status.textContent).toBe('You have unsaved changes')
      await pass(7000)
      expect(rendered.status.textContent).toBe('')
      rendered.type('first', 'Gra')
      await pass(2000)
      expect(rendered.status.textContent).toBe('')
    })

    it('says nothing of a change that was taken back', async () => {
      const rendered = await render(ONE)
      rendered.type('first', 'G')
      await pass(500)
      rendered.type('first', 'Ada')
      await pass(5000)
      expect(rendered.status.textContent).toBe('')
    })

    it('says that it saves, that it saved and that it failed', async () => {
      const runs = [deferred(), deferred()]
      let count = 0
      const rendered = await render({
        ...ONE,
        options: {
          ...ONE.options,
          onActionError: () => {},
          saveAction: () => runs[count++].promise,
        },
      })
      rendered.type('first', 'Grace')
      rendered.save.click()
      expect(rendered.status.textContent).toBe('Saving')
      runs[0].resolve()
      await pass()
      expect(rendered.status.textContent).toBe('Changes saved')
      rendered.type('first', 'Joan')
      rendered.save.click()
      runs[1].reject(new Error('offline'))
      await pass()
      expect(rendered.status.textContent).toBe('Changes could not be saved')
    })

    it('uses `labels`, and an empty text says nothing', async () => {
      const rendered = await render({
        ...ONE,
        options: {
          ...ONE.options,
          labels: { bar: 'Profil', saving: '', saved: 'Kaydedildi' },
          saveAction: () => Promise.resolve(),
        },
      })
      expect(rendered.bar.getAttribute('aria-label')).toBe('Profil')
      rendered.type('first', 'Grace')
      rendered.save.click()
      expect(rendered.status.textContent).toBe('')
      await pass()
      expect(rendered.status.textContent).toBe('Kaydedildi')
    })

    it.each([
      { name: 'missing', given: { status: false }, text: 'no Status is rendered' },
      {
        name: 'inside the Bar',
        given: { statusInBar: true },
        text: 'the Status is inside the Bar',
      },
    ])('warns when it is $name', async ({ given, text }) => {
      await render({ ...ONE, ...given })
      expect(warnings.mock.calls.flat().join()).toContain(text)
    })
  })

  it('renders the Bar hidden and the Status empty on the server', () => {
    const { k, saveBar } = loaded
    const instance = k.kernel.createInstance(saveBar.saveBarPrimitive, {
      host: k.testHost.host('server'),
      options: { dirty: true, forms: ['profile'] },
    })
    const { attrs } = k.testHost.render(instance as never, 'bar').result
    expect(attrs).toMatchObject({ inert: '', 'data-hidden': '', role: 'region' })
    expect(attrs.style).toBeUndefined()
  })
})
