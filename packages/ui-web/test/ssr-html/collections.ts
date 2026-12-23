import { getTagPartTag } from '@hamur/ui-dom/tag-list'
import { tagGroupPrimitive, tagGroupTagDefaults, tagGroupTags } from '@hamur/ui-dom/tag-group'
import {
  getTagsInputCount,
  tagsInputPrimitive,
  tagsInputTagDefaults,
  tagsInputTags,
} from '@hamur/ui-dom/tags-input'
import {
  getSignaturePadControlText,
  getSignaturePadPaths,
  signaturePadPrimitive,
  signaturePadTags,
} from '@hamur/ui-dom/signature-pad'
import {
  getImageCropperInstructionsText,
  imageCropperPrimitive,
  imageCropperTags,
} from '@hamur/ui-dom/image-cropper'
import { fileUploadPrimitive, fileUploadTags } from '@hamur/ui-dom/file-upload'
import { mentionInputPrimitive, mentionInputTags } from '@hamur/ui-dom/mention-input'
import { getTokenFieldHTML, tokenFieldPrimitive, tokenFieldTags } from '@hamur/ui-dom/token-field'
import type { TokenFieldValue } from '@hamur/ui-core/token-field'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import { shown } from './lists'
import '../../src/tag-group/index'
import '../../src/tags-input/index'
import '../../src/signature-pad/index'
import '../../src/image-cropper/index'
import '../../src/file-upload/index'
import '../../src/mention-input/index'
import '../../src/token-field/index'

type Props = Record<string, unknown>

const NOOP = () => {}

const without = (tags: Record<string, string>, ...slots: string[]) =>
  Object.fromEntries(Object.entries(tags).filter(([slot]) => !slots.includes(slot)))

/** A part's element with no `id`: the element takes its generated one when it binds. */
const withoutId = (html: string) => html.replace(/ id="[^"]*"/g, '')

/** The authored attributes but `aria-label`, which the five write on the part too. */
const named = (target: Primitive) =>
  [...optionNames(target), ...slotPropNames(target)].filter((name) => name !== 'aria-label')

const text = (instance: AnyInstance, read: (state: never, options: never) => unknown) =>
  String(read(instance.state as never, instance.options as never) ?? '')

/** A `multiple` TagGroup's value is the mode's value in an array. */
const listOf = (multiple: unknown, selected: unknown) =>
  multiple && selected != null ? [selected] : selected === null && multiple ? [] : selected

const tagGroupOptions = ({ value, defaultValue, multiple, onRemove, ...props }: Props) => ({
  ...props,
  multiple,
  value: listOf(multiple, value),
  defaultValue: listOf(multiple, defaultValue),
  onValueChange: value === undefined ? undefined : NOOP,
  onRemove: onRemove ? NOOP : undefined,
})

const tagValues = (empty: unknown) => (empty ? [] : ['a', 'b', 'c'])

const tagsInputOptions = ({ value, ...props }: Props) => ({
  ...props,
  value,
  onValueChange: value === undefined ? undefined : NOOP,
})

const entriesOf = (props: Props) => (props.value ?? props.defaultValue ?? []) as string[]

const signaturePadOptions = (props: Props) => ({
  name: 'signature',
  onValueChange: 'value' in props ? NOOP : undefined,
  ...props,
})

const imageCropperOptions = (props: Props) => ({
  onValueChange: 'value' in props ? NOOP : undefined,
  ...props,
})

/** Tags `a`, `b` and `c` (none with `empty`), each with its content, text and remove button. */
function tagGroup(): WebBuilder {
  const target = tagGroupPrimitive as unknown as Primitive
  const tags = tagGroupTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: named(target),
    rootOptions: tagGroupOptions,
    properties: ({ tagDisabled: _, empty, ...props }) => ({
      [names('root')]: authoredOf(target, tagGroupOptions(props)).properties,
      ...Object.fromEntries(
        tagValues(empty).map((value, index) => [
          `${names('tag')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ tagDisabled, empty, ...props }) {
      const own = tagGroupOptions(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const tagsHtml = tagValues(empty).map((value, key) => {
        const disabled = tagDisabled && value === 'a' ? true : undefined
        const tag = getTagPartTag({ key, value, disabled }, tagGroupTagDefaults)
        return at(
          'tag',
          { key, value, disabled },
          at(
            'tagContent',
            { key, tag },
            at('tagText', { key, tag }, value) + at('tagRemove', { key, tag }, '×'),
          ),
        )
      })
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root', { 'aria-label': props['aria-label'] }),
          tagsHtml.join('') + at('empty', {}, 'No filters'),
          authoredOf(target, own).attributes,
        ) + at('status', {})
      instance.destroy()
      return withoutId(html)
    },
  }
}

/** A List of one Tag per entry of the value, the Input and, with `clear`, the Clear. */
function tagsInput(): WebBuilder {
  const target = tagsInputPrimitive as unknown as Primitive
  const tags = without(tagsInputTags as Record<string, string>, 'hiddenInput', 'nameInput')
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: named(target),
    properties: ({ clear: _, field: __, ...props }) => ({
      [names('root')]: authoredOf(target, tagsInputOptions(props)).properties,
      ...Object.fromEntries(
        entriesOf(props).map((value, index) => [
          `${names('tag')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ clear, field: _, ...props }) {
      const own = tagsInputOptions(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const tagsHtml = entriesOf(props).map((value, key) => {
        const tag = getTagPartTag({ key, value }, tagsInputTagDefaults)
        return at(
          'tag',
          { key, value },
          at(
            'tagContent',
            { key, tag },
            at('tagText', { key, tag }, value) +
              (props.editable ? at('tagEditInput', { key, tag }) : '') +
              at('tagRemove', { key, tag }, '×'),
          ),
        )
      })
      const count = text(instance, getTagsInputCount as never)
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          at('list', { 'aria-label': 'Topics' }, tagsHtml.join('')) +
            `<${names('input')}><input ${attributesOf(instance, 'input')}>` +
            element(names('count'), tags.count, attributesOf(instance, 'count'), count) +
            `</${names('input')}>` +
            (clear ? at('clear', {}, '', ' aria-label="Clear all"') : ''),
          authoredOf(target, own).attributes,
        ) + at('status', {})
      instance.destroy()
      return withoutId(html)
    },
  }
}

/** A Control with a Guide and the Strokes, then Clear, Undo and Redo, submitted as `signature`. */
function signaturePad(): WebBuilder {
  const target = signaturePadPrimitive as unknown as Primitive
  const tags = without(signaturePadTags as Record<string, string>, 'hiddenInput')
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, signaturePadOptions(props)).properties,
    }),
    markup({ field: _, ...props }) {
      const own = signaturePadOptions(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const paths = getSignaturePadPaths(instance)
        .paths.map((d) => `<path fill="currentColor" d="${d}"></path>`)
        .join('')
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          at(
            'control',
            {},
            at('guide', {}, 'Sign here') +
              `<${names('strokes')}><svg ${attributesOf(instance, 'strokes')}>${paths}</svg></${names('strokes')}>` +
              at('stateText', {}, text(instance, getSignaturePadControlText as never)),
          ).replace(/^(<[\w-]+)/, '$1 aria-label="Signature"') +
            at('clear', {}, 'Clear') +
            at('undo', {}, 'Undo') +
            at('redo', {}, 'Redo'),
          authoredOf(target, own).attributes,
        ) + at('status', {})
      instance.destroy()
      return withoutId(html)
    },
  }
}

const HANDLES = ['top', 'right', 'bottom', 'left', 'top-left', 'bottom-right']

/** The Viewport with the Image and the Area (its Grid and Handles), and the Status. */
function imageCropper(): WebBuilder {
  const target = imageCropperPrimitive as unknown as Primitive
  const tags = without(imageCropperTags as Record<string, string>, 'hiddenInput')
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, imageCropperOptions(props)).properties,
      [names('image')]: { src: 'photo.png' },
    }),
    markup({ field: _, ...props }) {
      const own = imageCropperOptions(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const image = `<${names('image')}><img alt="" ${attributesOf(instance, 'image', { src: 'photo.png' })}></${names('image')}>`
      const area = at(
        'area',
        {},
        at('grid', {}) +
          HANDLES.map((position) => at('handle', { position })).join('') +
          at('instructions', {}, text(instance, getImageCropperInstructionsText as never)),
      )
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('viewport', {}, image + area) + at('status', {}),
        authoredOf(target, own).attributes,
      )
      instance.destroy()
      return withoutId(html)
    },
  }
}

/** A Dropzone (with `trigger`, a Trigger in it), the List and the rejected List, and the Clear. */
function fileUpload(): WebBuilder {
  const target = fileUploadPrimitive as unknown as Primitive
  const tags = fileUploadTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: ({ field: _, trigger: __, clear: ___, openOnPress: ____, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ field: _, trigger, clear, openOnPress, ...props }) {
      const instance = serverInstance(target, props)
      const at = shown(instance, partOf(instance, names, tags))
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at(
          'dropzone',
          { key: 'zone', openOnPress },
          'Drop files here' +
            (trigger ? at('trigger', { key: 'trigger', zone: 'zone' }, 'Browse') : ''),
        ) +
          at('list', {}) +
          at('list', { rejected: true }) +
          (clear ? at('clear', { text: 'Clear all' }, 'Clear all') : '') +
          `<${names('input')}><input ${attributesOf(instance, 'input')}></${names('input')}>` +
          at('status', {}),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return withoutId(html)
    },
  }
}

const PEOPLE = [
  { id: 'alice', label: 'Alice' },
  { id: 'bob', label: 'Bob' },
  { id: 'carol', label: 'Carol' },
]

/** A MentionInput's field and its popup of three items: the portal around the positioner, or the positioner in place (`inPlace`). */
function mentionInput(): WebBuilder {
  const target = mentionInputPrimitive as unknown as Primitive
  const tags: Record<string, string> = {
    root: '',
    ...without(mentionInputTags as Record<string, string>, 'hiddenInput'),
  }
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: ({ itemDisabled: _, inPlace: __, ...props }) => ({
      [names('root')]: { ...authoredOf(target, props).properties, items: PEOPLE },
      ...Object.fromEntries(
        PEOPLE.map((value, index) => [
          `${names('list')} > ${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ itemDisabled, inPlace, ...props }) {
      const instance = serverInstance(target, { ...props, items: undefined })
      const at = shown(instance, partOf(instance, names, tags))
      const value = String(props.value ?? props.defaultValue ?? '')
      const items = PEOPLE.map((person) =>
        at(
          'item',
          {
            key: person.id,
            value: person,
            disabled: person.id === 'bob' && itemDisabled ? true : undefined,
          },
          person.label,
        ),
      ).join('')
      const positioner = at(
        'positioner',
        {},
        at('popup', {}, at('arrow', {}) + at('empty', {}) + at('list', {}, items)),
      )
      const field = attributesOf(instance, 'input').replace(
        /(?<![\w-])value(?:="[^"]*")?(?= |$)/,
        '',
      )
      const html =
        element(
          names('root'),
          '',
          '',
          `<${names('input')}><textarea aria-label="Comment" ${field}>${value}</textarea></${names('input')}>` +
            (inPlace ? positioner : at('portal', {}, positioner)),
          authoredOf(target, props).attributes,
        ) + element(names('status'), tags.status, attributesOf(instance, 'status'))
      instance.destroy()
      return withoutId(html).replace(/ style(?=[ >])/g, '')
    },
  }
}

/** A TokenField's editing host and its popup of three items: the portal around the positioner, or the positioner in place (`inPlace`). */
function tokenField(): WebBuilder {
  const target = tokenFieldPrimitive as unknown as Primitive
  const tags: Record<string, string> = {
    root: '',
    ...without(tokenFieldTags as Record<string, string>, 'hiddenInput'),
  }
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: ({ itemDisabled: _, inPlace: __, ...props }) => ({
      [names('root')]: { ...authoredOf(target, props).properties, items: PEOPLE },
      ...Object.fromEntries(
        PEOPLE.map((value, index) => [
          `${names('list')} > ${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ itemDisabled, inPlace, ...props }) {
      const instance = serverInstance(target, { ...props, items: PEOPLE })
      const at = shown(instance, partOf(instance, names, tags))
      const value = (props.value ?? props.defaultValue ?? []) as TokenFieldValue
      const items = PEOPLE.map((person) =>
        at(
          'item',
          {
            key: person.id,
            value: person,
            disabled: person.id === 'bob' && itemDisabled ? true : undefined,
          },
          person.label,
        ),
      ).join('')
      const positioner = at(
        'positioner',
        {},
        at('popup', {}, at('arrow', {}) + at('empty', {}) + at('list', {}, items)),
      )
      const html =
        element(
          names('root'),
          '',
          '',
          `<${names('input')} aria-label="Message" ${attributesOf(instance, 'input')}>${getTokenFieldHTML(value)}</${names('input')}>` +
            (inPlace ? positioner : at('portal', {}, positioner)),
          authoredOf(target, props).attributes,
        ) +
        element(names('status'), tags.status, attributesOf(instance, 'status')) +
        element(names('tokenStatus'), tags.tokenStatus, attributesOf(instance, 'tokenStatus'))
      instance.destroy()
      return withoutId(html).replace(/ style(?=[ >])/g, '')
    },
  }
}

export function collectionsBuilders(): Record<string, WebBuilder> {
  return {
    'tag-group': tagGroup(),
    'tags-input': tagsInput(),
    'signature-pad': signaturePad(),
    'image-cropper': imageCropper(),
    'file-upload': fileUpload(),
    'mention-input': mentionInput(),
    'token-field': tokenField(),
  }
}
