import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compareStates,
  diffLines,
  formatHydration,
  formatKnown,
  formatReport,
  normalizeHtml,
  splitExpectedLogs,
} from './ssr-html'
import type { ExpectedLog, KnownDivergence } from './ssr-html-states'
import { enumerateStates, expectedLogs, knownDivergences, stateSpaces } from './ssr-html-states'

test('comments, framework attributes and attribute order do not count', () => {
  const react = '<span data-checked="" role="switch" id="base-ui-_R_0_">x</span>'
  const svelte =
    '<!--[--><span role="switch" _hk="0030" data-checked="" id="base-ui-s1">x</span><!--]-->'
  const angular =
    '<span ng-version="22" role="switch" id="base-ui-angular-1" data-checked="" ngh="0">x</span>'
  assert.equal(normalizeHtml(react), normalizeHtml(svelte))
  assert.equal(normalizeHtml(react), normalizeHtml(angular))
})

test('ids are renamed by order of appearance, references included', () => {
  const html =
    '<label id="L" for="I">a</label><input id="I" aria-labelledby="L missing" aria-describedby="I">'
  const lines = normalizeHtml(html).split('\n')
  assert.ok(lines.includes('  id="#0"'))
  assert.ok(lines.includes('  for="#1"'))
  assert.ok(lines.includes('  aria-labelledby="#0 <dangling>"'))
  assert.ok(lines.includes('  aria-describedby="#1"'))
})

test('a fragment href is renamed when it resolves, marked when a generated one dangles, else kept', () => {
  const link = (id: string, href: string) => normalizeHtml(`<p id="${id}"></p><a href="${href}">a</a>`)
  assert.equal(link('base-ui-_R_0_-a', '#base-ui-_R_0_-a'), link('base-ui-v-0-a', '#base-ui-v-0-a'))
  assert.ok(link('base-ui-s1-a', '#base-ui-s1-a').includes('href="#0"'))
  assert.ok(link('base-ui-s1-a', '#base-ui-s1-b').includes('href="#<dangling>"'))
  assert.ok(link('base-ui-s1-a', '#main').includes('href="#main"'))
})

const dangling = (id: string) => `<label for="${id}">a</label><input aria-labelledby="${id}">`

test('references to an id no element carries are equal whatever the id is', () => {
  assert.equal(normalizeHtml(dangling('base-ui-_R_1_')), normalizeHtml(dangling('base-ui-s9')))
  assert.ok(normalizeHtml(dangling('x')).includes('for="<dangling>"'))
})

test('a reference that resolves differs from one that dangles', () => {
  const resolves = '<label for="I">a</label><input id="I" aria-labelledby="I">'
  const dangles = '<label for="I">a</label><input id="J" aria-labelledby="I">'
  assert.notEqual(normalizeHtml(resolves), normalizeHtml(dangles))
})

test('a mixed aria-labelledby list renames what resolves and marks what dangles', () => {
  const react = '<b id="L"></b><input aria-labelledby="L r-1 r-2">'
  const vue = '<b id="v-L"></b><input aria-labelledby="v-L v-9 v-8">'
  assert.ok(
    normalizeHtml(react).split('\n').includes('  aria-labelledby="#0 <dangling> <dangling>"'),
  )
  assert.equal(normalizeHtml(react), normalizeHtml(vue))
  assert.notEqual(
    normalizeHtml(react),
    normalizeHtml('<b id="L"></b><input aria-labelledby="L L r-2">'),
  )
  assert.notEqual(
    normalizeHtml(react),
    normalizeHtml('<b id="L"></b><input aria-labelledby="r-1 L r-2">'),
  )
})

test('style is compared by declaration, with a zero length written 0px equal to 0', () => {
  const compact = '<i style="border:0;width:1px;margin:-1px;top:0"></i>'
  const spaced = '<i style="border: 0px; width: 1px; margin: -1px; top: 0px;"></i>'
  assert.equal(normalizeHtml(compact), normalizeHtml(spaced))
  assert.notEqual(
    normalizeHtml(compact),
    normalizeHtml('<i style="border:0;width:2px;margin:-1px;top:0"></i>'),
  )
  assert.notEqual(
    normalizeHtml('<i style="width:10px"></i>'),
    normalizeHtml('<i style="width:1px"></i>'),
  )
})

test('a dropped attribute, a changed value, an extra element and a changed text differ', () => {
  const base = '<span role="switch" aria-checked="true"><span data-checked=""></span></span>'
  const same = normalizeHtml(base)
  assert.notEqual(same, normalizeHtml('<span role="switch"><span data-checked=""></span></span>'))
  assert.notEqual(same, normalizeHtml(base.replace('"true"', '"false"')))
  assert.notEqual(same, normalizeHtml(`${base}<input type="checkbox">`))
  assert.notEqual(normalizeHtml('<b>a</b>'), normalizeHtml('<b>b</b>'))
  assert.equal(normalizeHtml('<b> a\n b </b>'), normalizeHtml('<b>a b</b>'))
})

test('enumerates each mode value with each boolean both ways', () => {
  const all = enumerateStates(stateSpaces.switch)
  assert.equal(new Set(all.map((state) => state.name)).size, all.length)
  const states = all.filter((state) => !('nativeButton' in state.props))
  assert.equal(states.length, 2 * 2 * 2 ** 3)
  const controlled = states.filter((state) => 'checked' in state.props)
  assert.equal(controlled.length, 16)
  assert.ok(states.every((state) => !('checked' in state.props && 'defaultChecked' in state.props)))
  for (const option of ['disabled', 'readOnly', 'required']) {
    assert.equal(states.filter((state) => state.props[option] === true).length, 16)
    assert.equal(states.filter((state) => state.props[option] === false).length, 16)
  }
})

test('diffLines lists removed and added lines', () => {
  assert.deepEqual(diffLines('a\nb\nc', 'a\nc\nd'), ['  a', '- b', '  c', '+ d'])
})

test('compareStates is empty for equal strings and groups the frameworks otherwise', () => {
  const states = [
    { name: 's1', props: {} },
    { name: 's2', props: {} },
  ]
  const same = '<span role="switch"></span>'
  const equal = compareStates(states, {
    'react-next': { s1: same, s2: same },
    vue: { s1: `<!--[-->${same}<!--]-->`, s2: same },
  })
  assert.deepEqual(equal, [])

  const differences = compareStates(states, {
    'react-next': { s1: same, s2: same },
    vue: { s1: same, s2: '<span></span>' },
    solid: { s1: same, s2: '<span></span>' },
  })
  assert.equal(differences.length, 1)
  assert.deepEqual(differences[0].groups, [['react-next'], ['vue', 'solid']])
  assert.deepEqual(
    differences[0].states.map((state) => state.name),
    ['s2'],
  )
  assert.deepEqual(differences[0].diffs, [['-   role="switch"']])
  const report = formatReport('x', 2, ['react-next', 'vue', 'solid'], differences)
  assert.match(report, /\[react-next\] differs from \[vue, solid\]/)
  assert.match(report, /role="switch"/)
  assert.match(formatReport('x', 2, ['react-next'], []), /identical/)
})

test('states with the same difference are reported once', () => {
  const states = [
    { name: 'a', props: {} },
    { name: 'b', props: {} },
  ]
  const differences = compareStates(states, {
    'react-next': { a: '<i></i>', b: '<i></i>' },
    vue: { a: '<i id="x"></i>', b: '<i id="x"></i>' },
  })
  assert.equal(differences.length, 1)
  assert.equal(differences[0].states.length, 2)
})

test('the neutral-test bridge host is transparent and a real wrapper element is not', () => {
  const inner = '<button aria-expanded="false">Open</button>'
  const bridged = `${inner}<base-ui-test-popover-portal style="display:contents;"></base-ui-test-popover-portal>`
  assert.equal(normalizeHtml(bridged), normalizeHtml(inner))
  assert.equal(normalizeHtml('<base-ui-test-x><i></i></base-ui-test-x>'), normalizeHtml('<i></i>'))
  assert.notEqual(normalizeHtml(inner), normalizeHtml(`${inner}<div></div>`))
})

test('popover enumerates defaultOpen, each modal value, keepMounted, inPlace and announce', () => {
  const states = enumerateStates(stateSpaces.popover)
  assert.equal(states.length, 2 * 3 * 2 * 2 + 3 * 2)
  assert.equal(new Set(states.map((state) => state.name)).size, states.length)
  assert.deepEqual(
    [...new Set(states.map((state) => state.props.modal))],
    [false, true, 'trap-focus'],
  )
  assert.equal(states.filter((state) => state.props.defaultOpen === true).length, 18)
  assert.equal(states.filter((state) => state.props.inPlace === true).length, 18)
  assert.equal(states.filter((state) => state.props.announce === true).length, 3)
  assert.ok(states.every((state) => !('open' in state.props)))
})

test('anything hydrating logged is listed with its framework and state', () => {
  assert.deepEqual(
    formatHydration({ vue: { a: [] }, solid: { b: ['Hydration mismatch\nmore'] } }),
    ['solid: hydrating "b" logged: Hydration mismatch'],
  )
})

const item = (tabindex: string, extra = '') => `<button tabindex="${tabindex}"${extra}>a</button>`
const groupStates = [
  { name: 'g1', props: { group: true } },
  { name: 'g2', props: { group: true } },
  { name: 'alone', props: { group: false } },
]
const tabindexEntry: KnownDivergence = {
  framework: 'angular',
  attribute: 'tabindex',
  states: (state) => state.props.group === true,
  reason: 'effects run on the server',
}
const render = (angular: string, vue = item('-1')) => ({
  'react-next': { g1: item('-1'), g2: item('-1'), alone: item('0') },
  vue: { g1: vue, g2: item('-1'), alone: item('0') },
  angular: { g1: angular, g2: angular, alone: item('0') },
})

test('a known divergence passes in its states and is reported with its reason', () => {
  const applied = new Map<KnownDivergence, number>()
  assert.equal(compareStates(groupStates, render(item('0')), [tabindexEntry], applied).length, 0)
  const { lines, stale } = formatKnown('toggle', [tabindexEntry], applied, [
    'react-next',
    'angular',
  ])
  assert.deepEqual(lines, [
    'toggle: angular tabindex in 2 states, known: effects run on the server',
  ])
  assert.deepEqual(stale, [])
})

test('the same difference outside the entry states, on another attribute or framework still fails', () => {
  const entry = [tabindexEntry]
  const outside = render(item('0'))
  outside.angular.alone = item('-1')
  assert.deepEqual(
    compareStates(groupStates, outside, entry).flatMap((d) => d.states.map((s) => s.name)),
    ['alone'],
  )
  const otherAttribute = render(
    item('0', ' aria-pressed="true"'),
    item('-1', ' aria-pressed="false"'),
  )
  for (const name of ['react-next', 'vue'] as const) {
    otherAttribute[name].g1 = otherAttribute[name].g2 = item('-1', ' aria-pressed="false"')
  }
  const differences = compareStates(groupStates, otherAttribute, entry)
  assert.ok(differences.some((d) => d.diffs.flat().some((line) => line.includes('aria-pressed'))))
  const otherFramework = render(item('0'), item('0'))
  assert.deepEqual(compareStates(groupStates, otherFramework, entry)[0].groups, [
    ['react-next', 'angular'],
    ['vue'],
  ])
})

test('a known divergence gives the framework the names it leaves out, and only those', () => {
  const slot = (name: string) => (name ? ` data-slot="${name}"` : '')
  const markup = (control: string, label = 'field-label') =>
    `<div${slot('field')}><label${slot(label)}>a</label><input${slot(control)}></div>`
  const entry: KnownDivergence = { framework: 'angular', attribute: 'data-slot', reason: 'r' }
  const html = (angular: string) => ({
    'react-next': { g1: markup('input'), g2: markup('input'), alone: markup('input') },
    angular: { g1: angular, g2: angular, alone: angular },
  })
  const applied = new Map<KnownDivergence, number>()
  assert.equal(compareStates(groupStates, html(markup('')), [entry], applied).length, 0)
  assert.equal(applied.get(entry), 3)
  assert.equal(compareStates(groupStates, html(markup('', 'other')), [entry]).length, 1)
  assert.equal(
    compareStates(groupStates, html(markup('').replace('>a<', '>b<')), [entry]).length,
    1,
  )
})

const popup = (names: string) => `<div${names} role="dialog"><h2 id="t">a</h2></div>`

test('a known style divergence covers a style left out on one element and shorter on another', () => {
  const states = [{ name: 'a', props: {} }]
  const full = '<div role="group" style="b:c;"><p style="a:b;b:c;">x</p></div>'
  const known: KnownDivergence[] = [
    { framework: 'angular', attribute: 'style', reason: 'drops b' },
  ]
  const compare = (angular: string) =>
    compareStates(states, { 'react-next': { a: full }, angular: { a: angular } }, known)
  assert.deepEqual(compare('<div role="group"><p style="a:b;">x</p></div>'), [])
  assert.equal(compare('<div role="group"><p style="a:b;">y</p></div>').length, 1)
  assert.equal(compare('<div role="group" hidden><p style="a:b;">x</p></div>').length, 1)
})

test('two entries give the framework two names it leaves out on one element', () => {
  const named = popup(' aria-labelledby="x" aria-describedby="y"')
  const entries: KnownDivergence[] = ['aria-labelledby', 'aria-describedby'].map((attribute) => ({
    framework: 'angular',
    attribute,
    reason: 'r',
  }))
  const html = (angular: string) => ({
    'react-next': { g1: named, g2: named, alone: named },
    angular: { g1: angular, g2: angular, alone: angular },
  })
  assert.equal(compareStates(groupStates, html(popup('')), entries).length, 0)
  assert.equal(compareStates(groupStates, html(popup('')), entries.slice(0, 1)).length, 1)
  assert.equal(compareStates(groupStates, html(popup('').replace('>a<', '>b<')), entries).length, 1)
})

test('an entry that matches nothing is stale', () => {
  const applied = new Map<KnownDivergence, number>()
  assert.equal(compareStates(groupStates, render(item('-1')), [tabindexEntry], applied).length, 0)
  const { lines, stale } = formatKnown('toggle', [tabindexEntry], applied, [
    'react-next',
    'angular',
  ])
  assert.deepEqual(lines, [])
  assert.equal(stale.length, 1)
  assert.deepEqual(formatKnown('toggle', [tabindexEntry], applied, ['react-next']).stale, [])
})

const overflow = 'Base UI: QR Code cannot encode a value of 3000 bytes at error correction level M.'
const logStates = [
  { name: 'long', props: { value: 'x'.repeat(3000) } },
  { name: 'short', props: { value: 'abc' } },
]
const overflowEntry: ExpectedLog = {
  match: /^Base UI: QR Code cannot encode/,
  states: (state) => state.props.value === 'x'.repeat(3000),
  reason: 'the overflow state is intended',
}

test('an expected log in a covered state is reported with its reason and does not fail', () => {
  const { unexpected, lines } = splitExpectedLogs(
    'qr-code',
    { vue: { long: [overflow], short: [] } },
    logStates,
    [overflowEntry],
  )
  assert.deepEqual(formatHydration(unexpected), [])
  assert.deepEqual(lines, [
    'qr-code: vue hydration logged 1 message(s) matching /^Base UI: QR Code cannot encode/, expected: the overflow state is intended',
  ])
})

test('a log no entry matches still fails, next to an expected one', () => {
  const { unexpected } = splitExpectedLogs(
    'qr-code',
    { solid: { long: [overflow, 'Hydration mismatch'], short: [] } },
    logStates,
    [overflowEntry],
  )
  assert.deepEqual(formatHydration(unexpected), [
    'solid: hydrating "long" logged: Hydration mismatch',
  ])
})

test('an expected message in a state the entry does not cover still fails', () => {
  const { unexpected, lines } = splitExpectedLogs(
    'qr-code',
    { svelte: { long: [], short: [overflow] } },
    logStates,
    [overflowEntry],
  )
  assert.deepEqual(lines, [])
  assert.deepEqual(formatHydration(unexpected), [`svelte: hydrating "short" logged: ${overflow}`])
})

test('a client transition never excuses a repeated attribute write', () => {
  for (const [id, tag, attribute] of [
    ['menu', 'hamur-menu-checkbox-item-indicator', 'hidden'],
    ['context-menu', 'hamur-context-menu-radio-item-indicator', 'hidden'],
    ['menubar', 'hamur-menu-radio-item-indicator', 'hidden'],
    ['menubar', 'hamur-menubar', 'aria-orientation'],
    ['menubar', 'hamur-menubar', 'data-orientation'],
    ['editable', 'hamur-editable-preview', 'hidden'],
    ['emoji-picker', 'hamur-emoji-picker-list', 'style'],
    ['lightbox', 'button', 'data-popup-open'],
    ['overflow-list', 'hamur-overflow-list-item', 'data-overflow-list-item'],
    ['tour', 'hamur-tour-positioner', 'hidden'],
  ] as const) {
    const message = `${tag}: the upgrade wrote ${attribute} again`
    for (const state of enumerateStates(stateSpaces[id])) {
      const covered = expectedLogs[id].some((rule) => rule.match.test(message) && rule.states(state))
      assert.equal(covered, false, `${id} ${state.name}: ${message}`)
    }
  }
})

test('only the portal marker for the authored Tour state can differ', () => {
  const markers = (props: Record<string, unknown>) =>
    knownDivergences.tour
      .filter((rule) => rule.extra === 'div' && (rule.states?.({ name: 'tour', props }) ?? true))
      .map((rule) => rule.attribute)
  assert.deepEqual(markers({ inPlace: true, keepMounted: true }), [])
  assert.deepEqual(markers({ keepMounted: true }), ['data-base-ui-portal'])
  assert.deepEqual(markers({ keepMounted: false }), ['hidden'])
})

test('adjacent text nodes split by a comment are one text node; a real text difference still counts', () => {
  assert.equal(normalizeHtml('<p>2<!-- --> form</p>'), normalizeHtml('<p>2 form</p>'))
  assert.equal(normalizeHtml('<p>+<!-- -->3</p>'), normalizeHtml('<p>+3</p>'))
  assert.notEqual(normalizeHtml('<p>2<!-- --> form</p>'), normalizeHtml('<p>3 form</p>'))
  assert.notEqual(normalizeHtml('<p>a<!-- --><b>x</b>c</p>'), normalizeHtml('<p>ac<b>x</b></p>'))
})
