import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import type {
  OptionDescriptor,
  Primitive,
  SlotRecord,
} from '../../../packages/ui-core/src/primitive/index'
import type { PartsSpec } from '../gen-parts'

/** Formats the source as the repository does, so the file is one `oxfmt --check` accepts. */
function format(text: string) {
  const run = spawnSync(
    'bunx',
    ['oxfmt', '-c', resolve(ROOT, 'scripts/ui/oxfmt.config.json'), '--stdin-filepath=index.ts'],
    {
      cwd: resolve(ROOT, 'scripts/ui'),
      input: text,
      encoding: 'utf8',
    },
  )
  if (run.status !== 0) {
    throw new Error(`gen-parts: oxfmt failed:\n${run.stderr}`)
  }
  return run.stdout
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const ROOT = resolve(import.meta.dirname, '../../..')
const quote = (text: string) => `'${text.replaceAll("'", "\\'")}'`

/** The slots another slot's `ref` entry names: the parts that take an `id`. */
function targetsOf(primitive: Primitive) {
  const targets = new Set<string>()
  for (const slot of Object.values<SlotRecord>(primitive.slots)) {
    for (const entry of Object.values(slot.attrs)) {
      if (typeof entry === 'object' && entry !== null && '~ref' in entry) {
        for (const target of (entry['~refs'] as string[] | undefined) ?? [
          entry['~ref'] as string,
        ]) {
          targets.add(target)
        }
      }
    }
  }
  return targets
}

/** A popup's slot props are typed through the file's `Prop` alias, which keeps each input on one line. */
let aliasProps = false

const isNullable = (descriptor: OptionDescriptor) =>
  (descriptor as { nullable?: boolean }).nullable === true

/** The TypeScript type of an option's value, from its descriptor's kind. */
function typeOf(key: string, descriptor: OptionDescriptor, slot: string | undefined) {
  switch (descriptor.kind) {
    case 'boolean':
    case 'number':
      return descriptor.kind
    case 'enum':
      return (descriptor.values ?? []).map((value) => JSON.stringify(value)).join(' | ')
    case 'string':
    case 'id':
      return isNullable(descriptor) ? 'string | null' : 'string'
    default:
      return slot
        ? aliasProps
          ? `Prop<${quote(slot)}, ${quote(key)}>`
          : `NonNullable<SlotPropsOf<typeof PRIMITIVE, ${quote(slot)}>[${quote(key)}]>`
        : `NonNullable<Options[${quote(key)}]>`
  }
}

interface Field {
  readonly name: string
  readonly type: string
  readonly required: boolean
  readonly initial: string
  readonly doc: string | undefined
  /** A boolean input also reads the bare attribute (`<span hamurSwitchRoot disabled>`). */
  readonly attribute?: boolean | undefined
  /** A number input also reads a static attribute (`<button delay="300">`). */
  readonly numeric?: boolean | undefined
  /** The input's own transform, from the component's data. */
  readonly transform?: { readonly name: string; readonly input: string } | undefined
  /** An action (`opt.action`): its transform registers each run with `PendingTasks`. */
  readonly action?: boolean | undefined
}

/** One typed signal input per option or slot prop, with the descriptor's default. */
function inputsOf(
  descriptors: Record<string, OptionDescriptor>,
  root: boolean,
  skip: ReadonlySet<string>,
  slot?: string | undefined,
) {
  const fields: Field[] = []
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (descriptor.kind === 'callback' || descriptor.internal || skip.has(key)) {
      continue
    }
    const type = typeOf(key, descriptor, slot)
    const controlled = root && descriptor.controlled
    const hasDefault = descriptor.default !== undefined && !controlled
    const attribute = descriptor.kind === 'boolean'
    fields.push({
      name: key,
      type: hasDefault || descriptor.required ? type : `${type} | undefined`,
      required: descriptor.required === true,
      initial: hasDefault ? literalOf(descriptor.default) : 'undefined',
      doc: descriptor.doc,
      attribute: attribute && (hasDefault || descriptor.required === true),
      numeric: descriptor.kind === 'number' && hasDefault,
      action: descriptor.action,
    })
    if (controlled && !skip.has(`default${capitalize(key)}`)) {
      fields.push({
        name: `default${capitalize(key)}`,
        type: `${type} | undefined`,
        required: false,
        initial: 'undefined',
        doc: undefined,
        attribute,
      })
    }
  }
  return fields
}

/** A default as source: JSON, except `Infinity`, which JSON writes as `null`. */
const literalOf = (value: unknown) =>
  typeof value === 'number' && !Number.isFinite(value) && !Number.isNaN(value)
    ? `${value < 0 ? '-' : ''}Infinity`
    : JSON.stringify(value)

const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

const inputLine = (field: Field) => {
  const doc = field.doc ? `  /** ${field.doc} */\n` : ''
  if (field.action)
    return `${doc}  readonly ${field.name} = input<${field.type}, ${field.type}>(undefined, { transform: actionTransform<${field.type}>() })`
  const call = field.transform
    ? field.required
      ? `input.required<${field.type}, ${field.transform.input}>({ transform: ${field.transform.name} })`
      : `input<${field.type}, ${field.transform.input}>(${field.initial}, { transform: ${field.transform.name} })`
    : field.numeric
      ? `input<${field.type}, unknown>(${field.initial}, { transform: numberAttribute })`
      : field.attribute
        ? field.required
          ? `input.required<${field.type}, unknown>({ transform: booleanAttribute })`
          : `input<${field.type}, unknown>(${field.initial}, { transform: booleanAttribute })`
        : field.required
          ? `input.required<${field.type}>()`
          : `input<${field.type}>(${field.initial})`
  if (!field.name.includes('-')) return `${doc}  readonly ${field.name} = ${call}`
  // A hyphenated name (`aria-label`) is the template's name of a camelCase member.
  const alias = `alias: ${quote(field.name)}`
  const aliased = call.includes('{ transform:')
    ? call.replace('{ transform:', `{ ${alias}, transform:`)
    : call.endsWith('()')
      ? `${call.slice(0, -1)}{ ${alias} })`
      : `${call.slice(0, -1)}, { ${alias} })`
  return `${doc}  readonly ${camel(field.name)} = ${aliased}`
}

/**
 * The outputs of the root. A popup's `onOpenChange` is `openChange` carrying `{ open, details }`
 * and `onOpenChangeComplete` is `openChangeComplete` carrying the open state itself, as Angular's
 * popups emit them; `injectPopupPart` emits the same shapes.
 */
function outputsOf(
  descriptors: Record<string, OptionDescriptor>,
  popup: string | undefined,
  inputs: ReadonlySet<string>,
  payloads: Record<string, string> = {},
  types: Record<string, string> = {},
) {
  const lines: string[] = []
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (inputs.has(key) || descriptor.internal) {
      continue
    } else if (popup && key === 'onOpenChange') {
      lines.push(`  readonly openChange = output<${popup}OpenChangeEvent>()`)
    } else if (descriptor.kind === 'callback' && key.endsWith('Complete') && !payloads[key]) {
      lines.push(`  readonly ${key.charAt(2).toLowerCase()}${key.slice(3)} = output<${types[key] ?? 'boolean'}>()`)
    } else if (descriptor.controlled) {
      const option = `Options[${quote(key)}]`
      const value = isNullable(descriptor)
        ? `Exclude<${option}, undefined>`
        : `NonNullable<${option}>`
      lines.push(
        `  readonly ${key}Change = output<{\n` +
          `    ${payloads[key] ?? key}: ${types[key] ?? value}\n` +
          `    details: ChangeDetailsOf<PrimitiveOptions<typeof PRIMITIVE>[${quote(key)}]>\n` +
          `  }>()`,
      )
    } else if (descriptor.kind === 'callback') {
      const name = `${key.charAt(2).toLowerCase()}${key.slice(3)}`
      const call = `Parameters<NonNullable<Options[${quote(key)}]>>`
      if (types[key]) {
        // A callback whose output carries what the hook emits (`highlightChange` emits the value alone).
        lines.push(`  readonly ${name} = output<${types[key]}>()`)
        continue
      }
      lines.push(
        `  readonly ${name} = output<{ ${payloads[key] ?? 'value'}: ${call}[0]; details: ${call}[1] }>()`,
      )
    }
  }
  return lines
}

const INPUT_REF =
  `  /** Receives the hidden input element. */\n` +
  `  readonly inputRef = input<RefInput<HTMLInputElement>>(undefined)`

type ExtraInput = {
  type: string
  initial: string
  doc?: string
  required?: boolean
  alias?: string
  transform?: { from: string; name: string; input: string }
}

/** The inputs a part's configuration adds beside its primitive's. */
function extraInputs(inputs: Record<string, ExtraInput>) {
  return Object.entries(inputs).map(([key, extra]) => {
    const options = [
      extra.alias && `alias: ${quote(extra.alias)}`,
      extra.transform && `transform: ${extra.transform.name}`,
    ].filter(Boolean)
    const types = `${extra.type}${extra.transform ? `, ${extra.transform.input}` : ''}`
    const call = extra.required
      ? `input.required<${types}>(${options.length ? `{ ${options.join(', ')} }` : ''})`
      : `input<${types}>(${extra.initial}${options.length ? `, { ${options.join(', ')} }` : ''})`
    return `${extra.doc ? `  /** ${extra.doc} */\n` : ''}  readonly ${key} = ${call}`
  })
}

/** One import per module of the hooks the parts call. */
function hookImports(spec: PartsSpec, used: (name: string) => boolean) {
  const modules = new Map<string, Set<string>>()
  for (const {
    hooks,
    slot,
    injected,
    getters,
    afterContent,
    check,
    transforms,
    inputs,
    providers,
    extends: base,
    shared,
  } of Object.values(spec.angular ?? {})) {
    const entries = [
      ...Object.values(shared?.inputs ?? {}).map((input) => input.transform),
      hooks,
      base,
      slot,
      ...(providers ?? []),
      afterContent,
      check,
      ...Object.values(injected ?? {}),
      ...Object.values(getters ?? {}),
      ...Object.values(transforms ?? {}),
      ...Object.values(inputs ?? {}).map((input) => input.transform),
    ]
    for (const entry of entries) {
      if (entry && used(entry.name)) {
        modules.set(entry.from, (modules.get(entry.from) ?? new Set()).add(entry.name))
      }
    }
  }
  return [...modules].map(([from, names]) => `import { ${[...names].join(', ')} } from '${from}'`)
}

/** A slot's change callback is an output carrying the callback's argument. */
function slotOutputsOf(
  descriptors: Record<string, OptionDescriptor>,
  slot: string,
  payloads: Record<string, string> = {},
  inputs: ReadonlySet<string> = new Set(),
) {
  const lines: string[] = []
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (descriptor.kind === 'callback' && !inputs.has(key)) {
      const name = `${key.charAt(2).toLowerCase()}${key.slice(3)}`
      const call = `Parameters<NonNullable<SlotPropsOf<typeof PRIMITIVE, ${quote(slot)}>[${quote(key)}]>>`
      lines.push(
        payloads[key]
          ? `  readonly ${name} = output<{ ${payloads[key]}: ${call}[0]; details: ${call}[1] }>()`
          : `  readonly ${name} = output<${call}[0]>()`,
      )
    }
  }
  return lines
}

/** The slots a capability renders itself and the Field references that render nothing. */
function capabilitySlots(primitive: Primitive) {
  const capabilities = primitive.capabilities as Record<string, any>
  return new Set<string>([
    ...(capabilities.hiddenInput?.slots ?? []),
    ...(capabilities.fieldControl ? ['fieldLabel', 'fieldDescription'] : []),
  ])
}

/** Options and props the popup renderer fills in itself. */
const POPUP_OWN = new Set(['renderer', 'nodeId', 'parentId'])

function hostOf(
  slot: SlotRecord,
  targeted: boolean,
  unbound: string[] = [],
  written: string[] = [],
) {
  const entries: string[] = []
  for (const name of slot.names) {
    if (name !== 'id' && name !== 'style' && !written.includes(name)) {
      entries.push(
        `    '[attr.${name}]': "${unbound.includes(name) ? `part.attrs()[${quote(name)}]` : `part.attr(${quote(name)})`}",`,
      )
    }
  }
  if (targeted || slot.names.includes('id')) {
    entries.push(`    '[attr.id]': 'part.id()',`)
  }
  return entries
}

/**
 * The Angular parts of a primitive (02 · Generic renderers, Angular): one standalone directive per
 * slot with typed signal inputs, one output per change callback, `host` metadata for the slot's
 * attribute names, and a body that is one `injectPart` call. Mapping only; the logic is the
 * renderer's.
 */
export function generateAngular(spec: PartsSpec): Record<string, string> {
  const { primitive } = spec
  const component = primitive.name.split('-').map(capitalize).join('')
  const targets = targetsOf(primitive)
  const capabilities = primitive.capabilities as Record<string, any>
  const skipped = capabilitySlots(primitive)
  const control: string | undefined = capabilities.fieldControl?.slot
  const slots = Object.entries<SlotRecord>(primitive.slots).filter(
    ([name]) => !skipped.has(name) && !spec.angular?.[name]?.skip,
  )
  const rootless = spec.angular?.root?.skip === true
  const hasRootSlot = 'root' in primitive.slots
  // The parts `injectFormControl` runs on (`primitiveForm.ts`): the one the hidden input follows and
  // the Field's control. Only they import it, so a component without a form control does not ship it.
  const formParts = new Set<string>()
  if (capabilities.hiddenInput) {
    formParts.add(hasRootSlot ? 'root' : (control ?? capabilities.hiddenInput.control))
  }
  if (control && !capabilities.popup) formParts.add(control)
  // A primitive of one capability slot (Presence) is one directive, which also holds the options.
  const lone =
    slots.length === 1 &&
    !hasRootSlot &&
    Object.values(capabilities).some((entry) => (entry?.slots ?? []).includes(slots[0][0]))
  const popup: { portal: string } | undefined = capabilities.popup
  aliasProps = Boolean(popup)
  const anchored = slots.some(([name]) => name === 'positioner')
  const own: ReadonlySet<string> = popup ? POPUP_OWN : new Set(['renderer'])
  const out: string[] = []
  const classes: string[] = []
  const rootClass = `${component}Root`
  if (!hasRootSlot && !lone && !rootless) {
    slots.unshift(['', undefined as never])
  }
  for (const [name, slot] of slots) {
    const root = name === 'root' || name === '' || lone
    const className = lone ? component : root ? rootClass : `${component}${capitalize(name)}`
    const named = spec.angular?.[name || 'root']
    const exported = named?.class ?? className
    classes.push(exported)
    const stateType = `${exported}State`
    // A selector that names an element (`input[hamurX]`) is used as written.
    const selector = named?.selector?.includes('[')
      ? named.selector
      : `[${named?.selector ?? `hamur${className}`}]`
    const selectors = [
      selector,
      ...(named?.alsoSelectedBy ?? []).map((attribute) => `[${attribute}]`),
    ]
    const exportAs = named?.exportAs ?? selector.slice(1, -1)
    const lines: string[] = ['']
    const portal = popup?.portal === name
    const positioner = popup && name === 'positioner'
    if (name) {
      lines.push(
        `export type ${stateType} = ${named?.state ?? `SlotStateOf<typeof PRIMITIVE, ${quote(name)}>`}`,
        '',
      )
    }
    lines.push(`@Directive({`)
    lines.push(
      `  selector: '${
        portal
          ? selectors.map((entry) => `ng-template${entry}`).join(', ')
          : root && !name
            ? `${selector}, ng-container${selector}`
            : selectors.join(', ')
      }',`,
    )
    if (name || popup || named?.exportAs) {
      lines.push(`  exportAs: '${exportAs}',`)
    }
    const added = (named?.providers ?? [])
      .map((provider) =>
        provider.spread === undefined
          ? `, ${provider.name}`
          : `, ...${provider.name}(${provider.spread})`,
      )
      .join('')
    if (root) {
      lines.push(
        `  providers: [providePrimitive(PRIMITIVE)${popup ? ', providePopupRoot(PRIMITIVE)' : ''}${added}],`,
      )
    } else if (added) {
      lines.push(`  providers: [${added.slice(2)}],`)
    } else if (portal) {
      lines.push(`  providers: [providePopupPortal(() => ${exported})],`)
    } else if (positioner) {
      lines.push(`  providers: [providePopupPositioner(() => ${exported})],`)
    }
    const shared = name === 'root' ? named?.shared : undefined
    const sharedNames = new Set([
      ...(shared?.options ?? []),
      ...Object.keys(shared?.inputs ?? {}),
      ...(shared ? ['inputRef'] : []),
    ])
    const host = (
      name && !portal ? hostOf(slot, targets.has(name), named?.unbound, named?.written) : []
    ).filter(
      (entry) => !Object.keys(named?.host ?? {}).some((key) => entry.includes(`${quote(key)}:`)),
    )
    // Core focuses an element it binds that carries `autofocus`.
    for (const [attribute, value] of Object.entries(named?.host ?? {})) {
      host.push(`    ${quote(attribute)}: ${quote(value)},`)
    }
    if (named?.autoFocus) host.push(`    '[attr.autofocus]': "autoFocus() ? '' : null",`)
    if (host.length && !shared) {
      lines.push(`  host: {`, ...host, `  },`)
    }
    const init = popup && (root || name === 'trigger')
    const implemented = [init && 'OnInit', named?.afterContent && 'AfterContentInit'].filter(
      Boolean,
    )
    const base = shared?.declare ?? named?.extends?.name
    lines.push(
      `})`,
      `export class ${exported}${named?.generics ? `<${named.generics}>` : ''}${base ? ` extends ${base}` : ''}${implemented.length ? ` implements ${implemented.join(', ')}` : ''} {`,
    )
    const slotFields = name
      ? inputsOf(slot.props, false, new Set([...own, ...(named?.own ?? [])]), name)
      : []
    // A popup's trigger is named by its `id`; the renderer passes it as the part's key.
    for (const field of slotFields) {
      if (popup && field.name === 'key') {
        slotFields[slotFields.indexOf(field)] = { ...field, name: 'id' }
      }
    }
    const fields = [
      ...(root
        ? inputsOf(
            primitive.options,
            true,
            new Set([...own, ...(named?.skipOptions ?? []), ...sharedNames]),
          )
        : []),
      ...slotFields,
    ]
    if (portal) {
      fields.push({
        name: 'attrs',
        type: 'Record<string, any> | undefined',
        required: false,
        initial: 'undefined',
        doc: 'Extra attributes of the portal element.',
      })
    }
    // A popup's `id` is an attribute on the element, as it has always been.
    if (name && targets.has(name) && !(popup && name === 'popup')) {
      fields.push({
        name: 'id',
        type: 'string | undefined',
        required: false,
        initial: 'undefined',
        doc: undefined,
      })
    }
    if (named?.autoFocus) {
      fields.push({
        name: 'autoFocus',
        type: 'boolean',
        required: false,
        initial: 'false',
        doc: 'Whether to focus the element after it first renders.',
        attribute: true,
      })
    }
    const memberOf = (field: Field) => {
      const transform = named?.transforms?.[field.name]
      if (transform) {
        return inputLine({
          ...field,
          type: transform.type,
          initial: transform.initial ?? field.initial,
          transform,
        })
      }
      return inputLine(
        named?.types?.[field.name]
          ? { ...field, type: `${named.types[field.name]} | undefined` }
          : field,
      )
    }
    const members = fields.map(memberOf)
    if (
      positioner &&
      [
        'Select',
        'Combobox',
        'Menu',
        'Tooltip',
        'Popover',
        'PreviewCard',
        'NavigationMenu',
      ].includes(component)
    ) {
      members.push(
        `  readonly positionerProps = input<Partial<Pick<SlotPropsOf<typeof PRIMITIVE, 'positioner'>, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>>>()`,
      )
    }
    members.push(...extraInputs(named?.inputs ?? {}))
    if (root && capabilities.hiddenInput && !named?.own?.includes('inputRef') && !shared) {
      members.push(INPUT_REF)
    }
    if (root) {
      members.push(
        ...outputsOf(
          primitive.options,
          popup ? component : undefined,
          new Set([
            ...Object.keys(named?.inputs ?? {}),
            ...(named?.skipOptions ?? []),
            ...sharedNames,
          ]),
          named?.payloads,
          named?.types,
        ),
      )
    }
    if (shared?.declare) {
      // The class the segment fields' Roots extend: the options they share, their inputs and outputs, and the host.
      const ownOptions = Object.keys(primitive.options).filter(
        (key) => !shared.options.includes(key),
      )
      const baseFields = inputsOf(primitive.options, true, new Set([...own, ...ownOptions]))
      lines.splice(
        1,
        0,
        `@Directive({`,
        `  host: {`,
        ...host,
        `  },`,
        `})`,
        `export abstract class ${shared.declare} {`,
        [
          ...baseFields.map(memberOf),
          ...extraInputs(shared.inputs ?? {}),
          ...(capabilities.hiddenInput ? [INPUT_REF] : []),
          ...outputsOf(
            primitive.options,
            undefined,
            new Set(ownOptions),
            named?.payloads,
            named?.types,
          ),
          `  protected abstract readonly part: PartRef`,
        ].join('\n'),
        `}`,
        '',
      )
    }
    for (const [output, type] of Object.entries(named?.outputs ?? {})) {
      const line = `  readonly ${output} = output<${type}>()`
      const generated = members.findIndex((member) =>
        member.startsWith(`  readonly ${output} = output<`),
      )
      if (generated >= 0) members[generated] = line
      else members.push(line)
    }
    if (name) {
      members.push(
        ...slotOutputsOf(
          slot.props,
          name,
          named?.payloads,
          new Set([
            ...Object.keys(named?.inputs ?? {}),
            ...Object.keys(named?.outputs ?? {}).map(
              (output) => `on${output.charAt(0).toUpperCase()}${output.slice(1)}`,
            ),
          ]),
        ),
      )
      members.push(
        `  readonly className = input<ClassNameInput<${stateType}>>(undefined)`,
        `  readonly styleFn = input<StyleInput<${stateType}>>(undefined)`,
      )
    }
    if (named?.check) {
      members.push(`  private readonly ɵcheck = ${named.check.name}(this)`)
    }
    members.push(
      `  protected readonly part = ${popup ? (portal ? 'injectPopupPortal' : 'injectPopupPart') : 'injectPart'}(PRIMITIVE, ${named?.slot ? `${named.slot.name}()` : name ? quote(name) : 'null'}, this${named?.hooks ? `, ${named.hooks.name}(this)` : formParts.has(name) ? ', undefined' : ''}${formParts.has(name) ? ', injectFormControl' : ''}${popup && anchored && !portal ? (named?.hooks || formParts.has(name) ? '' : ', undefined') + ', anchoredKit' : ''})`,
    )
    if (name) {
      const taken = members.some((member) => member.includes('  readonly state = input'))
      members.push(`  readonly ${taken ? 'partState' : 'state'} = this.part.state`)
    }
    for (const [member, key] of Object.entries(named?.members ?? {})) {
      members.push(`  readonly ${member} = computed(() => this.state().${key})`)
    }
    for (const [member, injected] of Object.entries(named?.injected ?? {})) {
      members.push(
        `${injected.doc ? `  /** ${injected.doc} */\n` : ''}  readonly ${member} = ${injected.name}(${[injected.owner && 'this', injected.arg].filter(Boolean).join(', ')})`,
      )
    }
    for (const [member, getter] of Object.entries(named?.getters ?? {})) {
      members.push(
        `  private readonly ɵ${member} = ${getter.name}()`,
        `  get ${member}(): ${getter.type} {`,
        `    return this.ɵ${member}()`,
        `  }`,
      )
    }
    for (const [member, attribute] of Object.entries(named?.linked ?? {})) {
      members.push(`  readonly ${member} = linkedSignal(() => this.part.attr(${quote(attribute)}))`)
    }
    if (named?.afterContent) {
      members.push(
        `  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement`,
        `  ngAfterContentInit() {`,
        `    ${named.afterContent.name}(this.host)`,
        `  }`,
      )
    }
    if (popup && root && 'onOpenChange' in primitive.options) {
      members.push(
        `  /** The payload of the trigger that opened the popup. */`,
        `  readonly payload = this.part.payload`,
        `  /** The popup's store; reading it wakes a closed popup. */`,
        `  get store(): ${component}Store {`,
        `    return this.part.store() as ${component}Store`,
        `  }`,
      )
    }
    if (init) {
      members.push(
        `  ngOnInit() {`,
        ...(named?.check ? [`    this.ɵcheck()`] : []),
        `    this.part.init()`,
        `  }`,
      )
    }
    if (portal) {
      members.push(
        `  /** The element the content is rendered into. */`,
        `  readonly portal = this.part.portal`,
      )
    }
    if (positioner) {
      members.push(`  declare readonly ɵdefaultInputs: PositionerDefaultInputs`)
    }
    if (name === 'root' && capabilities.hiddenInput) {
      members.push(`  inputElementRef = () => this.part.inputElement()`)
    }
    lines.push(members.join('\n'), `}`)
    out.push(...lines)
  }
  if (!rootless && !classes.some((name) => name.toLowerCase() === component.toLowerCase())) {
    out.push('', `export const ${component} = [${classes.join(', ')}] as const`)
  }
  out.push('')
  const body = out.join('\n')
  const used = (name: string) => new RegExp(`\\b${name}\\b`).test(body)
  const aliased = /\bOptions\[/.test(body)
  const kernel = [
    'ChangeDetailsOf',
    'OptionsOf',
    'PrimitiveOptions',
    'SlotName',
    'SlotPropsOf',
    'SlotStateOf',
  ].filter(
    (name) =>
      used(name) ||
      (aliased && ['OptionsOf', 'PrimitiveOptions'].includes(name)) ||
      (used('Prop') && ['SlotName', 'SlotPropsOf'].includes(name)),
  )
  const core = [
    'AfterContentInit',
    'Directive',
    'ElementRef',
    'OnInit',
    'booleanAttribute',
    'computed',
    'inject',
    'input',
    'linkedSignal',
    'numberAttribute',
    'output',
  ]
    .filter((name) => used(name === 'input' ? 'input' : name))
  const lifecycle = core.filter((name) => name === 'AfterContentInit' || name === 'OnInit')
  const text = [
    `// Generated by scripts/ui/gen-parts.ts from the primitive; do not edit.`,
    ...(lifecycle.length ? [`import type { ${lifecycle.join(', ')} } from '@angular/core'`] : []),
    `import { ${core.filter((name) => !lifecycle.includes(name)).join(', ')} } from '@angular/core'`,
    ...(kernel.length
      ? [`import type { ${kernel.join(', ')} } from '@hamur/ui-core/primitive/index'`]
      : []),
    `import { ${spec.primitiveExport ?? 'primitive'} as PRIMITIVE } from '${spec.primitiveImport}'`,
    ...(used('ClassNameInput')
      ? [`import type { ClassNameInput, StyleInput } from '${spec.internals}/hostProps'`]
      : []),
    ...(used('RefInput') ? [`import type { RefInput } from '${spec.internals}/refs'`] : []),
    ...(popup
      ? [
          ...(used('providePrimitive')
            ? [`import { providePrimitive } from '${spec.internals}/primitive'`]
            : []),
          ...(used('PositionerDefaultInputs')
            ? [`import type { PositionerDefaultInputs } from '${spec.internals}/defaultInputs'`]
            : []),
          `import { ${['injectPopupPart', 'injectPopupPortal', 'providePopupPortal', 'providePopupRoot'].filter((name) => used(name)).join(', ')} } from '${spec.internals}/primitive-popup'`,
          ...(used('anchoredKit') || used('providePopupPositioner')
            ? [
                `import { ${['anchoredKit', 'providePopupPositioner'].filter((name) => used(name)).join(', ')} } from '${spec.internals}/primitive-popup-anchored'`,
              ]
            : []),
          ...(used(`${component}OpenChangeEvent`) || used(`${component}Store`)
            ? [
                `import type { ${[`${component}OpenChangeEvent`, `${component}Store`].filter(used).join(', ')} } from '${spec.types}'`,
              ]
            : []),
        ]
      : [`import { injectPart, providePrimitive } from '${spec.internals}/primitive'`]),
    ...(used('PartRef') ? [`import type { PartRef } from '${spec.internals}/primitive'`] : []),
    ...(used('injectFormControl')
      ? [`import { injectFormControl } from '${spec.internals}/primitiveForm'`]
      : []),
    ...(used('actionTransform')
      ? [`import { actionTransform } from '${spec.internals}/actionTransform'`]
      : []),
    ...hookImports(spec, used),
    ...(aliased ? ['', `type Options = OptionsOf<PrimitiveOptions<typeof PRIMITIVE>>`] : []),
    ...(used('Prop')
      ? [
          '',
          'type Prop<',
          '  K extends SlotName<typeof PRIMITIVE>,',
          '  N extends keyof SlotPropsOf<typeof PRIMITIVE, K>,',
          '> = NonNullable<SlotPropsOf<typeof PRIMITIVE, K>[N]>',
        ]
      : []),
    body,
  ].join('\n')
  return { 'index.ts': format(text) }
}
