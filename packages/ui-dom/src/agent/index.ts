import { makeEventPreventable, realm } from '@hamur/ui-core'
import type { BoundPart } from '@hamur/ui-core'
import { lifetimeOf, actFor, agentTools, createBridge } from '@hamur/ui-core/agent/index'
import type {
  Agent,
  AgentStep,
  AllowRequest,
  PageReader,
  ToolAllowRequest,
} from '@hamur/ui-core/agent/index'
import { warn } from '@hamur/ui-utils/warn'
import { isHeld } from '../primitive/bind'

export { agentTools } from '@hamur/ui-core/agent/index'
export type {
  Agent,
  AgentEntry,
  AgentPage,
  AgentPart,
  AgentQuery,
  AgentResult,
  AgentStep,
  AgentStepResult,
  AllowRequest,
  ToolAllowRequest,
} from '@hamur/ui-core/agent/index'

const HIDDEN = 'data-agent-hidden'
const SECRET = 'data-agent-secret'
const CONFIRM = 'data-agent-confirm'
const MARK = 'data-agent-'
const MARKS = new Set([HIDDEN, SECRET, CONFIRM])
// Roles whose name comes from their content (WAI-ARIA 1.2, "Name From: contents").
const FROM_CONTENT = new Set([
  'button',
  'cell',
  'checkbox',
  'columnheader',
  'gridcell',
  'heading',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'row',
  'rowheader',
  'switch',
  'tab',
  'tooltip',
  'treeitem',
])
const CONTENT_TAGS = new Set(['BUTTON', 'A', 'SUMMARY', 'OPTION', 'LEGEND', 'CAPTION'])

const fold = (text: string | null | undefined) =>
  (text ?? '').slice(0, 1000).replace(/\s+/g, ' ').trim()

/** The element's parent, through a shadow root to its host. */
const parentOf = (element: Element): Element | null =>
  element.parentElement ??
  ((element.getRootNode() as ShadowRoot).host as Element | undefined) ??
  null

const byId = (element: Element, id: string) => {
  const root = element.getRootNode() as Document | ShadowRoot
  return root.getElementById?.(id)
}

/** The accessible name, by the steps of accname 1.2 a component's element needs. */
function accessibleName(
  element: Element,
  read: (node: Element | null | undefined) => string,
): string {
  const labelledBy = element.getAttribute('aria-labelledby')
  const label = fold(element.getAttribute('aria-label'))
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => id && (id === element.id && label ? label : read(byId(element, id))))
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  if (label) return label
  const labels = (element as HTMLInputElement).labels
  if (labels && labels.length) {
    const text = Array.from(labels, (node) => read(node))
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  const role = element.getAttribute('role')
  if (role ? FROM_CONTENT.has(role) : CONTENT_TAGS.has(element.tagName)) {
    const text = read(element)
    if (text) return text
  }
  return fold(element.getAttribute('title'))
}

type Root = Document | Element | ShadowRoot

const credentials = /^(password-input|payment-card|otp-field)(-|$)/
const sensitiveToken = /(?:^|\s)(?:current-password|new-password|one-time-code|cc-\S+)(?:\s|$)/i
const sensitive = (el: Element) =>
  el.matches('input[type=password i]') || sensitiveToken.test(el.getAttribute('autocomplete') ?? '')

function ancestors(el: Element, owners: Map<Element, Element[]>, slots = true) {
  const seen = new Set<Element>()
  const pending = [el]
  while (pending.length) {
    const node = pending.pop()!
    if (seen.has(node)) continue
    seen.add(node)
    const parent = parentOf(node) ?? node.ownerDocument.defaultView?.frameElement
    if (parent) pending.push(parent)
    if (slots && node.assignedSlot) pending.push(node.assignedSlot)
    const extra = owners.get(node)
    if (extra) pending.push(...extra)
  }
  return seen
}

const searchInput = (instance: BoundPart['instance']) =>
  Array.from(realm.parts.keys()).find(
    (p) =>
      p.instance.primitive.name === 'search-field-input' &&
      (p.state as { root?: { instance: unknown } }).root?.instance === instance,
  )?.el

export function createPageReader(
  root: Root | undefined = typeof document === 'undefined' ? undefined : document,
): PageReader {
  const doc = root?.ownerDocument ?? root
  const owners = new Map<Element, Element[]>()
  const protectedNodes = new WeakSet<Element>()
  const privateNodes = new Set<Element>()
  const remember = (records: MutationRecord[]) => {
    for (const { target, attributeName, oldValue } of records) {
      if (
        attributeName === 'type'
          ? oldValue?.toLowerCase() === 'password'
          : sensitiveToken.test(oldValue ?? '')
      )
        protectedNodes.add(target as Element)
    }
  }
  const observer = root && new MutationObserver(remember)
  const observe = (node: Node) =>
    observer?.observe(node, {
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['type', 'autocomplete'],
    })
  if (doc) observe(doc)
  if (root && root !== doc) observe(root)
  function hideLinked(el: Element) {
    for (const label of Array.from((el as HTMLInputElement).labels ?? [])) privateNodes.add(label)
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-errormessage']) {
      for (const id of el.getAttribute(attr)?.split(/\s+/) ?? []) {
        const node = byId(el, id)
        if (node) privateNodes.add(node)
      }
    }
  }
  const path = (el: Element) => ancestors(el, owners)
  const inScope = (el: Element) =>
    root &&
    el.ownerDocument === doc &&
    (root === doc ||
      root.contains(el) ||
      Array.from(ancestors(el, owners, false)).some((node) => root.contains(node)))
  function inspect(el: Element) {
    const nodes = path(el)
    let hidden = !inScope(el)
    let secret = false
    let confirm: string | undefined
    for (const node of nodes) {
      hidden ||=
        privateNodes.has(node) ||
        protectedNodes.has(node) ||
        sensitive(node) ||
        node.hasAttribute(HIDDEN)
      secret ||= node.hasAttribute(SECRET)
      confirm ??= node.getAttribute(CONFIRM) ?? undefined
      if (process.env.NODE_ENV !== 'production' && !hidden && !secret) {
        for (const { name } of Array.from(node.attributes)) {
          if (name.startsWith(MARK) && !MARKS.has(name)) {
            warn(
              `The attribute \`${name}\` is not an agent mark, so the agent bridge ignores it.`,
              'Use `data-agent-hidden`, `data-agent-secret` or `data-agent-confirm`.',
            )
          }
        }
      }
    }
    return {
      hidden,
      secret,
      confirm: confirm === undefined ? undefined : fold(confirm).slice(0, 200),
    }
  }
  function read(el: Element | null | undefined) {
    if (!el) return ''
    let result = ''
    const walk = (node: Element) => {
      const marks = inspect(node)
      if (marks.hidden || marks.secret || node.matches('script,style,textarea,input,video,audio'))
        return
      if (node.matches('td,th,[role=cell],[role=gridcell]')) result += ' '
      for (const child of Array.from(node.childNodes)) {
        if (result.length >= 1000) break
        if (child.nodeType === 3) result += (child.nodeValue ?? '').slice(0, 1000)
        else if (child.nodeType === 1) walk(child as Element)
      }
    }
    walk(el)
    return fold(result)
  }
  return {
    dispose() {
      observer?.disconnect()
      owners.clear()
      privateNodes.clear()
    },
    refresh() {
      owners.clear()
      privateNodes.clear()
      if (observer) remember(observer.takeRecords())
      const trees = new Set<Document | ShadowRoot>()
      const groups = new Map<BoundPart['instance'], BoundPart[]>()
      for (const part of realm.parts.keys()) {
        if (part.el.ownerDocument !== doc || !part.el.isConnected) continue
        trees.add(part.el.getRootNode() as Document | ShadowRoot)
        const list = groups.get(part.instance) ?? []
        list.push(part)
        groups.set(part.instance, list)
      }
      for (const tree of trees) {
        if (tree !== doc) observe(tree)
        for (const el of tree.querySelectorAll('input,textarea,select,[autocomplete]')) {
          if (sensitive(el)) protectedNodes.add(el)
          if (protectedNodes.has(el)) privateNodes.add(el)
          if (el.closest('[data-agent-secret],[data-agent-hidden]')) hideLinked(el)
        }
      }
      for (const [instance, parts] of groups) {
        const anchors = parts
          .filter((p) => p.slot === 'root' || p.slot === 'trigger')
          .map((p) => p.el)
        const denied =
          credentials.test(instance.primitive.name) || parts.some((p) => protectedNodes.has(p.el))
        for (const { el, slot } of parts) {
          if (denied) privateNodes.add(el)
          if (anchors.length && slot !== 'root')
            owners.set(el, [...(owners.get(el) ?? []), ...anchors])
        }
      }
      for (const el of privateNodes) hideLinked(el)
      for (const [instance, parts] of groups) {
        for (const { el } of parts) {
          const { hidden, secret } = inspect(el)
          if (hidden || secret) hideLinked(el)
        }
        if (
          instance.primitive.name === 'field' &&
          parts.some(({ el }) => Array.from(privateNodes).some((node) => path(node).has(el)))
        ) {
          for (const { el } of parts) privateNodes.add(el)
        }
      }
    },
    visible({ el }) {
      if (
        !el.isConnected ||
        el.ownerDocument !== doc ||
        el.closest('[hidden],[aria-hidden=true i]')
      )
        return false
      if (el.checkVisibility)
        return el.checkVisibility({
          checkVisibilityCSS: true,
          checkOpacity: true,
          contentVisibilityAuto: true,
        })
      for (const node of ancestors(el, new Map())) {
        const style = el.ownerDocument.defaultView?.getComputedStyle(node)
        if (style?.display === 'none' || style?.visibility === 'hidden' || style?.opacity === '0')
          return false
      }
      return true
    },
    marks({ instance, el }) {
      const flags = inspect(el)
      if (instance.primitive.name === 'search-field') {
        const input = searchInput(instance)
        if (input) {
          const marks = inspect(input)
          flags.secret ||= marks.secret || marks.hidden
          flags.confirm ??= marks.confirm
        }
      }
      if (!['password-input', 'payment-card', 'otp-field'].includes(instance.primitive.name))
        return flags
      const nodes = Array.from(path(el))
      if (
        !inScope(el) ||
        nodes.some((node) => node.hasAttribute(HIDDEN) || node.hasAttribute(SECRET))
      )
        return flags
      return { hidden: true, secret: true, confirm: undefined, privateEntry: true }
    },
    label({ el, instance }) {
      const name = accessibleName(el, read)
      if (name || instance.primitive.name !== 'search-field') return name
      const input = searchInput(instance)
      return input ? accessibleName(input, read) : ''
    },
    text: ({ el }) => read(el),
    contains: (outer, inner) => path(inner.el).has(outer.el),
    compare(a, b) {
      if (a.el === b.el) return 0
      return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    },
    available(el) {
      const marks = inspect(el)
      return (
        !marks.hidden &&
        !marks.secret &&
        el.isConnected &&
        !el.matches(':disabled,[readonly],[inert]')
      )
    },
    control(part) {
      const el = part.el
      const input =
        part.instance.primitive.name === 'search-field'
          ? searchInput(part.instance)
          : el.matches('input,textarea')
            ? el
            : el.querySelector('input:not([type=hidden]),textarea')
      if (
        !input ||
        !input.isConnected ||
        !input.matches(
          'textarea,input:not([type]),input:is([type=text i],[type=search i],[type=email i],[type=url i],[type=tel i])',
        )
      )
        return
      const marks = inspect(input)
      if (marks.hidden || marks.secret || input.matches(':disabled,[readonly],[inert]')) return
      const field = input as HTMLInputElement
      return {
        element: field,
        value: field.value,
        write(value: string) {
          if (field.maxLength >= 0 && value.length > field.maxLength) return false
          const view = field.ownerDocument.defaultView!
          const proto =
            field.tagName === 'TEXTAREA'
              ? view.HTMLTextAreaElement.prototype
              : view.HTMLInputElement.prototype
          Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(field, value)
          field.dispatchEvent(new view.Event('input', { bubbles: true, composed: true }))
          return true
        },
      }
    },
    held({ instance, slot, props, el }) {
      const state = instance.part(slot as never, props).evaluate(props).state as {
        readOnly?: boolean
        pending?: boolean
      }
      return (
        isHeld(state) ||
        !!state.readOnly ||
        !!state.pending ||
        Array.from(path(el)).some(
          (node) =>
            node.matches(
              ':disabled,[disabled],[readonly],[inert],[aria-disabled=true i],[aria-readonly=true i]',
            ) ||
            // A modal hides its trigger's branch, which does not contain the portaled controls.
            (node.matches('[aria-hidden=true i]') &&
              (!node.hasAttribute('data-base-ui-inert') || ancestors(el, new Map()).has(node))),
        )
      )
    },
    press(part: BoundPart) {
      const view = part.el.ownerDocument.defaultView!
      // Never dispatched: the binding runtime runs the part's handlers as for a click on it.
      const event = new view.MouseEvent('click', { bubbles: true, cancelable: true })
      makeEventPreventable(event)
      realm.parts.get(part)?.dispatch(event)
    },
    settle(signal) {
      return new Promise<void>((resolve) => {
        let frame: number | undefined
        let task: ReturnType<typeof setTimeout> | undefined
        const finish = () => {
          if (frame !== undefined) cancelAnimationFrame(frame)
          clearTimeout(task)
          signal.removeEventListener('abort', finish)
          resolve()
        }
        signal.addEventListener('abort', finish)
        if (signal.aborted) finish()
        else if (typeof requestAnimationFrame === 'function')
          frame = requestAnimationFrame(() => {
            task = setTimeout(finish)
          })
        else task = setTimeout(finish)
      })
    },
  }
}

export interface CreateAgentOptions {
  allow: (request: AllowRequest) => boolean | Promise<boolean>
  root?: Root
  timeout?: number
}

export function createAgent(options: CreateAgentOptions): Agent {
  if (typeof options?.allow !== 'function') throw new Error('createAgent requires allow')
  return createBridge({
    reader: createPageReader(options.root),
    allow: options.allow,
    timeout: options.timeout,
  })
}

export interface RegisterToolsOptions {
  /**
   * Decides each step the browser's agent asks for, after the agent's own `allow`: the browser's
   * agent is not one the app wrote. `text` is the `data-agent-confirm` text, when there is one.
   */
  allow: (request: ToolAllowRequest) => boolean | Promise<boolean>
  /** Put before each tool's name (default `ui.`): `ui.snapshot`, `ui.query` and `ui.act`. */
  prefix?: string | undefined
}

interface ModelContext extends EventTarget {
  waitForToolsUntil?(promise: Promise<void>): void
  registerTool(tool: object, options: { signal: AbortSignal }): Promise<unknown>
}

// WebMCP's tool name: 1 to 128 ASCII letters, digits, `_`, `-` and `.`.
const TOOL_NAME = /^[\w.-]{1,128}$/

export function registerTools(agent: Agent, { allow, prefix = 'ui.' }: RegisterToolsOptions) {
  const act = actFor(agent)
  if (typeof allow !== 'function') {
    throw new Error(
      "Base UI: registerTools needs an `allow` function. The browser's agent is not one the app " +
        'wrote, so the app must decide every step it asks for. Pass `allow: (request) => ...` ' +
        'returning true for the steps that may run.',
    )
  }
  if (!act) {
    throw new Error(
      'Base UI: registerTools got an agent that createAgent did not make, so it cannot ask ' +
        '`allow` before each step. Pass the agent createAgent returns.',
    )
  }
  if (!TOOL_NAME.test(`${prefix}snapshot`)) {
    throw new Error(
      `Base UI: registerTools got the prefix "${prefix}", which makes tool names WebMCP rejects: ` +
        'a name is 1 to 128 ASCII letters, digits, "_", "-" or ".". Pass a prefix of at most 120 ' +
        'of those characters, such as "shop.".',
    )
  }
  return registerBrowserTools(agent, act, allow, prefix)
}

async function untilAbort(promise: Promise<void>, signal: AbortSignal) {
  let cancel: () => void
  const aborted = new Promise<never>((_, reject) => {
    cancel = () => reject(signal.reason)
    if (signal.aborted) cancel()
    else signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    await Promise.race([promise, aborted])
    signal.throwIfAborted()
  } finally {
    signal.removeEventListener('abort', cancel!)
  }
}

function registerBrowserTools(
  agent: Agent,
  act: NonNullable<ReturnType<typeof actFor>>,
  allow: RegisterToolsOptions['allow'],
  prefix: string,
) {
  const controller = new AbortController()
  const context =
    typeof document === 'undefined'
      ? undefined
      : (document as Document & { modelContext?: ModelContext }).modelContext
  const off = () => controller.abort()
  const signal = controller.signal
  const lifetime = lifetimeOf(agent)
  if (!context || typeof context.registerTool !== 'function' || lifetime.aborted)
    return Object.assign(off, { ready: Promise.resolve() })
  lifetime.addEventListener('abort', off, { once: true, signal })
  const tools = agentTools()
  const names = new Set(Object.keys(tools).map((key) => prefix + key))
  document.addEventListener(
    'hamur:webmcp-register',
    (event) => {
      const name = (event as CustomEvent).detail
      if (names.has(name)) {
        off()
        event.preventDefault()
      }
    },
    { signal },
  )
  const activity = new Map<string, AbortController>()
  for (const type of ['toolactivated', 'toolcancel']) {
    if ('on' + type in context && typeof context.addEventListener === 'function')
      context.addEventListener(
        type,
        (event) => {
          const name = (event as Event & { toolName: string }).toolName
          if (!names.has(name)) return
          if (type === 'toolactivated') {
            if (!activity.has(name)) activity.set(name, new AbortController())
          } else {
            activity.get(name)?.abort()
            activity.delete(name)
          }
        },
        { signal },
      )
  }
  const registered = Promise.all(
    Object.values(tools).map(async (tool) => {
      const name = prefix + tool.name
      try {
        await context.registerTool(
          {
            name,
            description: tool.description,
            inputSchema: tool.inputSchema,
            // Web IDL only reads dictionary members the browser supports.
            get outputSchema() {
              return tool.outputSchema
            },
            annotations: {
              readOnlyHint: tool !== tools.act,
              consequentialHint: tool === tools.act,
              untrustedContentHint: true,
            },
            async execute(input: Record<string, unknown>, options?: { signal?: AbortSignal }) {
              const execution = options?.signal ?? activity.get(name)?.signal
              const call = execution ? AbortSignal.any([signal, execution]) : signal
              await untilAbort(ready, call)
              call.throwIfAborted()
              if (tool === tools.act)
                return act({ steps: input?.steps as AgentStep[] }, { allow, signal: call })
              return tool === tools.query ? agent.query(input) : agent.snapshot(input)
            },
          },
          { signal },
        )
      } catch (error) {
        if (
          process.env.NODE_ENV !== 'production' &&
          !['NotAllowedError', 'AbortError'].includes((error as Error)?.name)
        ) {
          warn(
            `registerTools could not register the tool \`${name}\`: ${String(error)}.`,
            'A second registerTools call with the same prefix takes a name already registered:',
            "call the first one's unregister, or pass another `prefix`.",
          )
        }
        throw new Error(
          `WebMCP tool ${name} could not register. All three UI tools were withdrawn.`,
          { cause: error },
        )
      }
    }),
  ).then(() => undefined)
  const timer = setTimeout(
    () => controller.abort(new Error('WebMCP registration timed out')),
    10000,
  )
  const ready = untilAbort(registered, signal).finally(() => clearTimeout(timer))
  ready.catch(off)
  try {
    if (typeof context.waitForToolsUntil === 'function') context.waitForToolsUntil(ready)
  } catch (error) {
    off()
    throw error
  }
  return Object.assign(off, { ready })
}
