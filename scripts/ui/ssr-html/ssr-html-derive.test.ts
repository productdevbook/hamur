import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trees } from '../../../tests/ui/src/ssr-html/trees'
import { treeNames } from '../../../packages/ui-core/src/primitive/tree'
import {
  alternatives,
  deriveSpace,
  derivedGroups,
  primitiveTree,
  sampledGroups,
} from './ssr-html-derive'
import { enumerateStates, residues, stateSpaces } from './ssr-html-states'

const options = {
  checked: { kind: 'boolean', controlled: true },
  disabled: { kind: 'boolean', default: false },
  loopFocus: { kind: 'boolean', default: true },
  orientation: { kind: 'enum', values: ['horizontal', 'vertical'] },
  mode: { kind: 'enum', controlled: true, values: ['a', 'b'] },
  name: { kind: 'string' },
  max: { kind: 'number', default: 5 },
  selection: { kind: 'value', controlled: true },
  onChange: { kind: 'callback' },
  anchor: { kind: 'element' },
  nodeId: { kind: 'id' },
  renderer: { kind: 'boolean', internal: true },
  open: { kind: 'boolean', model: true },
}

const props = (group: { props: Record<string, unknown> }[]) =>
  group.map((alternative) => alternative.props)

const groupOf = (key: string, skip = {}, taken = new Set<string>()) =>
  derivedGroups(options, skip, taken).find((entry) => entry.key === key)?.group ?? []

test('a controlled boolean or enum is one group over the key and its default', () => {
  assert.deepEqual(props(groupOf('checked')), [
    { checked: true },
    { checked: false },
    { defaultChecked: true },
    { defaultChecked: false },
  ])
  assert.deepEqual(props(groupOf('mode')), [
    { mode: 'a' },
    { mode: 'b' },
    { defaultMode: 'a' },
    { defaultMode: 'b' },
  ])
})

test('a boolean is both ways, and not given as well when it is true by default', () => {
  assert.deepEqual(props(groupOf('disabled')), [{ disabled: true }, { disabled: false }])
  assert.deepEqual(props(groupOf('loopFocus')), [
    { loopFocus: undefined },
    { loopFocus: true },
    { loopFocus: false },
  ])
})

test('an enum is not given, then each value', () => {
  assert.deepEqual(props(groupOf('orientation')), [
    { orientation: undefined },
    { orientation: 'horizontal' },
    { orientation: 'vertical' },
  ])
})

test('values a descriptor cannot give, and keys another part owns, give no group', () => {
  assert.deepEqual(
    derivedGroups(options).map((entry) => entry.key),
    ['checked', 'disabled', 'loopFocus', 'orientation', 'mode'],
  )
})

test('a skipped key and a key the residue gives take no group, by the key or its default', () => {
  const found = derivedGroups(options, { disabled: 'why' }, new Set(['defaultChecked']))
  assert.deepEqual(
    found.map((entry) => entry.key),
    ['loopFocus', 'orientation', 'mode'],
  )
})

test('an alternative names its prop and value', () => {
  assert.deepEqual(alternatives('format', [undefined, { style: 'percent' }]), [
    { name: 'format=undefined', props: { format: undefined } },
    { name: 'format={"style":"percent"}', props: { format: { style: 'percent' } } },
  ])
})

test('a descriptor boolean enters the space of its component without the residue naming it', () => {
  const space = deriveSpace('switch', { fixed: { name: 'a' } })
  const names = new Set(space.groups.flat().flatMap((entry) => Object.keys(entry.props)))
  for (const name of ['checked', 'defaultChecked', 'disabled', 'readOnly', 'required']) {
    assert.ok(names.has(name), name)
  }
  assert.ok(names.has('nativeButton'))
})

test('a controlled value the descriptors cannot sample is refused until its samples give values', () => {
  assert.throws(
    () => deriveSpace('rating', {}, {}),
    /cannot give sample values for value of rating/,
  )
  assert.doesNotThrow(() =>
    deriveSpace('rating', {}, { value: [null, 3], defaultValue: [undefined, 2] }),
  )
})

test('samples give a controlled key one group over the key and its default, any other option its own', () => {
  const found = sampledGroups('widget', options, {
    max: [undefined, 10],
    defaultSelection: [undefined, 'b'],
    name: ['x'],
    selection: ['a'],
  })
  assert.deepEqual(
    found.map((entry) => entry.key),
    ['max', 'selection', 'name'],
  )
  assert.deepEqual(props(found[1].group), [
    { selection: 'a' },
    { defaultSelection: undefined },
    { defaultSelection: 'b' },
  ])
  assert.deepEqual(props(found[0].group), [{ max: undefined }, { max: 10 }])
})

test('a sample of no option, of a boolean or enum, or of an option another part owns is refused', () => {
  for (const prop of ['nothing', 'disabled', 'orientation', 'defaultMax', 'renderer']) {
    assert.throws(
      () => sampledGroups('widget', options, { [prop]: [true] }),
      new RegExp(`samples of widget give ${prop}, which is no string, number or value option`),
    )
  }
})

test('a residue that gives or skips a sampled prop is refused', () => {
  const samples = { value: [null, 3], defaultValue: [undefined, 2] }
  assert.throws(
    () => deriveSpace('rating', { modes: [{ prop: 'defaultValue', values: [1] }] }, samples),
    /gives or skips defaultValue, which `ratingSamples` already samples/,
  )
  assert.throws(
    () => deriveSpace('rating', { skip: { value: 'why' } }, samples),
    /gives or skips value, which `ratingSamples` already samples/,
  )
})

test('the samples groups come after the residue modes and before its options', () => {
  const space = deriveSpace(
    'rating',
    {
      modes: [{ prop: 'extra', values: [1, 2] }],
      options: [{ prop: 'other', values: [undefined, 'o'] }],
    },
    { step: [undefined, 0.5], value: [null], defaultValue: [undefined] },
    { component: 'Rating', root: { part: 'Root', options: true } },
  )
  assert.deepEqual(
    space.groups.slice(0, 4).map((group) => Object.keys(group[0].props)[0]),
    ['extra', 'step', 'value', 'other'],
  )
})

test('a switch that the descriptors already give is refused', () => {
  assert.throws(
    () => deriveSpace('switch', { switches: ['disabled'] }),
    /gives disabled, which its descriptors or its `fixed` already give/,
  )
})

test('a single option that gives no group is refused', () => {
  assert.throws(
    () => deriveSpace('switch', { single: ['nothing'] }),
    /lists nothing as `single`, but its descriptors give no such group/,
  )
})

test('a component whose crossed groups are too many is refused until some are single', () => {
  assert.throws(
    () =>
      deriveSpace(
        'tree',
        {
          modes: [
            { prop: 'value', values: [null, 'a1'] },
            { prop: 'expanded', values: [undefined] },
          ],
        },
        {},
      ),
    /crosses \d+ states for tree, over 8192/,
  )
})

test('single options are varied beside every alternative of the first group only', () => {
  const crossed = { fixed: { name: 'a' } }
  const space = deriveSpace('switch', { ...crossed, single: ['nativeButton'] })
  const without = enumerateStates({ ...space, single: undefined })
  const withButton = enumerateStates(space).filter((state) => 'nativeButton' in state.props)
  assert.equal(withButton.length, space.groups[0].length * 2)
  assert.equal(enumerateStates(space).length, without.length + withButton.length)
  assert.deepEqual(
    withButton
      .map((state) => state.props.nativeButton)
      .filter((value, index, all) => all.indexOf(value) === index),
    [true, false],
  )
  assert.ok(withButton.every((state) => state.props.disabled === true))
  assert.ok(without.every((state) => !('nativeButton' in state.props)))
})

test('every state space has states with unique names', () => {
  for (const [id, space] of Object.entries(stateSpaces)) {
    const states = enumerateStates(space)
    assert.ok(states.length > 0, id)
    assert.equal(new Set(states.map((state) => state.name)).size, states.length, id)
  }
})

test('the names a tree reads that no option or residue gives are switches', () => {
  const tree = {
    component: 'Switch',
    root: {
      part: 'Field.Root',
      when: 'field',
      children: [
        { part: 'Root', keep: true as const, options: true as const, bind: { disabled: 'locked' } },
        { text: 'Name', when: '!nativeButton' },
      ],
    },
  }
  const space = deriveSpace('switch', { fixed: { name: 'a' } }, {}, tree)
  const switches = space.groups.slice(-2).map((group) => props(group))
  assert.deepEqual(switches, [
    [{ field: true }, { field: false }],
    [{ locked: true }, { locked: false }],
  ])
  const without = deriveSpace('switch', { fixed: { name: 'a' } }, {}, undefined)
  assert.equal(space.groups.length, without.groups.length + 2)
})

test('an option the residue skips is a switch when the tree reads it', () => {
  const tree = { component: 'Switch', root: { part: 'Root', when: 'checked' } }
  const space = deriveSpace('switch', { fixed: { name: 'a' }, skip: { checked: 'why' } }, {}, tree)
  assert.deepEqual(
    space.groups.slice(-1).map((group) => props(group)),
    [[{ checked: true }, { checked: false }]],
  )
})

test('a tree reads the names on both sides of a bar and none of the names its function gives', () => {
  const tree = {
    component: 'Rating',
    root: {
      part: 'Root',
      when: 'a|!b',
      fn: { args: ['$entry'] },
      children: [{ part: 'Item', when: '$entry.type=page', bind: { key: '$entry.key' } }],
    },
  }
  assert.deepEqual(treeNames(tree), ['a', 'b'])
})

test('a loop over the function value reads no state name, a loop over a state name reads it', () => {
  const tree = {
    component: 'Calendar',
    root: {
      part: 'Root',
      children: [
        {
          part: 'Grid',
          repeat: ['visibleMonths'],
          fn: { args: ['$grid'] },
          children: [{ part: 'Row', each: ['$grid.weeks'], as: '$week' }],
        },
        { part: 'Item', each: ['items'] },
      ],
    },
  }
  assert.deepEqual(treeNames(tree), ['items'])
})

test('a residue switch the tree already reads is refused', () => {
  const tree = { component: 'Switch', root: { part: 'Root', when: 'field' } }
  assert.throws(
    () => deriveSpace('switch', { switches: ['field'] }, {}, tree),
    /lists field as switches, which `switchTree` already reads/,
  )
})

test('an id is built from its tree in the neutral layer exactly when its primitive has one', () => {
  const withTree = Object.keys(stateSpaces).filter((id) => primitiveTree(id, residues[id]?.from))
  assert.deepEqual(withTree.toSorted(), Object.keys(trees).toSorted())
})
