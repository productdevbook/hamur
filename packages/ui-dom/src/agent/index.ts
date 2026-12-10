import { makeEventPreventable, realm } from '@hamur/ui-core'
import type { BoundPart } from '@hamur/ui-core'
import { actFor, agentTools, createBridge } from '@hamur/ui-core/agent/index'
import type {
  Agent,
  AgentStep,
  AllowRequest,
  Marks,
  PageReader,
  ToolAllowRequest,
} from '@hamur/ui-core/agent/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { isHeld } from '../primitive/bind'

export { agentTools } from '@hamur/ui-core/agent/index'
export type {
  Agent,
  AgentEntry,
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

const fold = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

/** The element's parent, through a shadow root to its host. */
const parentOf = (element: Element): Element | null =>
  element.parentElement ??
  ((element.getRootNode() as ShadowRoot).host as Element | undefined) ??
  null

const byId = (element: Element, id: string) => {
  const root = element.getRootNode() as Document | ShadowRoot
  return root.getElementById?.(id) ?? element.ownerDocument.getElementById(id)
}

/** The accessible name, by the steps of accname 1.2 a component's element needs. */
function accessibleName(element: Element): string {
  const labelledBy = element.getAttribute('aria-labelledby')
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => fold(id && byId(element, id)?.textContent))
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  const label = fold(element.getAttribute('aria-label'))
  if (label) return label
  const labels = (element as HTMLInputElement).labels
  if (labels && labels.length) {
    const text = Array.from(labels, (node) => fold(node.textContent))
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  const role = element.getAttribute('role')
  if ((role ? FROM_CONTENT.has(role) : CONTENT_TAGS.has(element.tagName)) && element.textContent) {
    const text = fold(element.textContent)
    if (text) return text
  }
  return fold(element.getAttribute('title'))
}

/**
 * The page reader (01 · Layers, Page): the marks, accessible names and visibility of the elements
 * the binding runtime bound, and a press through the binding runtime.
 */
export function createPageReader(): PageReader {
  return {
    visible({ el }) {
      if (!el.isConnected) return false
      const check = (el as Element & { checkVisibility?: () => boolean }).checkVisibility
      if (check) return check.call(el)
      // No layout (jsdom): rendered unless it or an ancestor is not displayed.
      const view = el.ownerDocument.defaultView!
      for (let node: Element | null = el; node; node = parentOf(node)) {
        if (view.getComputedStyle(node).display === 'none') return false
      }
      return true
    },
    marks({ el }) {
      let hidden = false
      let secret = false
      let confirm: string | undefined
      for (let node: Element | null = el; node; node = parentOf(node)) {
        hidden ||= node.hasAttribute(HIDDEN)
        secret ||= node.hasAttribute(SECRET)
        confirm ??= node.getAttribute(CONFIRM) ?? undefined
        if (process.env.NODE_ENV !== 'production') {
          for (const { name } of Array.from(node.attributes)) {
            if (name.startsWith(MARK) && !MARKS.has(name)) {
              warn(
                `The attribute \`${name}\` is not an agent mark, so the agent bridge ignores it.`,
                `Use \`${HIDDEN}\`, \`${SECRET}\` or \`${CONFIRM}\`.`,
              )
            }
          }
        }
      }
      return { hidden, secret, confirm: confirm === undefined ? undefined : fold(confirm) } as Marks
    },
    label: ({ el }) => accessibleName(el),
    text: ({ el }) => fold(el.textContent),
    contains: (outer, inner) => contains(outer.el, inner.el),
    compare(a, b) {
      if (a.el === b.el) return 0
      return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    },
    held: ({ instance, slot, props }) =>
      isHeld(instance.part(slot as never, props).evaluate(props).state),
    press(part: BoundPart) {
      const view = part.el.ownerDocument.defaultView!
      // Never dispatched: the binding runtime runs the part's handlers as for a click on it.
      const event = new view.MouseEvent('click', { bubbles: true, cancelable: true })
      makeEventPreventable(event)
      realm.parts.get(part)?.dispatch(event)
    },
    settle() {
      // A frame, then a task: every framework has rendered and bound what the step changed.
      return new Promise((resolve) => {
        const done = () => setTimeout(resolve)
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(done)
        else done()
      })
    },
  }
}

export interface CreateAgentOptions {
  /**
   * Decides each step on a component inside `data-agent-confirm`; without it such a step fails
   * with "Needs a person".
   */
  allow?: ((request: AllowRequest) => boolean | Promise<boolean>) | undefined
  /** How long `allow` may take, in milliseconds (default 30,000); then the step is refused. */
  timeout?: number | undefined
}

/**
 * The agent bridge for the page: `snapshot`, `query` and `act` over the components on it, through
 * each primitive's `agent.actions` (01 · The primitive, rule 15). Paid only by a page that calls it.
 */
export function createAgent({ allow, timeout }: CreateAgentOptions = {}): Agent {
  return createBridge({ reader: createPageReader(), allow, timeout })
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

interface ModelContext {
  registerTool(tool: object, options: { signal: AbortSignal }): Promise<unknown>
}

// WebMCP's tool name: 1 to 128 ASCII letters, digits, `_`, `-` and `.`.
const TOOL_NAME = /^[\w.-]{1,128}$/

/**
 * Registers the agent's `snapshot`, `query` and `act` with the browser's agent through WebMCP's
 * `document.modelContext.registerTool` (decision 93), where the browser has it; elsewhere it does
 * nothing. Returns the unregister. Paid only by a page that calls it.
 */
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
  if (process.env.NODE_ENV !== 'production' && !TOOL_NAME.test(`${prefix}snapshot`)) {
    throw new Error(
      `Base UI: registerTools got the prefix "${prefix}", which makes tool names WebMCP rejects: ` +
        'a name is 1 to 128 ASCII letters, digits, "_", "-" or ".". Pass a prefix of at most 120 ' +
        'of those characters, such as "shop.".',
    )
  }
  const controller = new AbortController()
  const context =
    typeof document === 'undefined'
      ? undefined
      : (document as Document & { modelContext?: ModelContext }).modelContext
  if (context) {
    const kept = new Set(Array.from(realm.kept, (instance) => instance.primitive))
    const tools = agentTools([...kept].sort((a, b) => (a.name < b.name ? -1 : 1)))
    const run = {
      snapshot: () => agent.snapshot(),
      query: (input: object) => agent.query(input),
      act: (input: { steps?: AgentStep[] }, options?: { signal?: AbortSignal }) =>
        act({ steps: input?.steps ?? [] }, { allow, signal: options?.signal }),
    }
    for (const tool of [tools.snapshot, tools.query, tools.act]) {
      const name = `${prefix}${tool.name}`
      context
        .registerTool(
          {
            ...tool,
            name,
            annotations: {
              readOnlyHint: tool !== tools.act,
              consequentialHint: tool === tools.act,
              // Labels and text are the page's, which can hold what its users wrote.
              untrustedContentHint: true,
            },
            execute: async (input: never, options?: { signal?: AbortSignal }) =>
              run[tool.name as 'act'](input, options),
          },
          { signal: controller.signal },
        )
        .catch((error: { name?: string } | undefined) => {
          // A permissions policy without `tools`, or an unregister before the browser finished.
          if (
            process.env.NODE_ENV !== 'production' &&
            error?.name !== 'NotAllowedError' &&
            error?.name !== 'AbortError'
          ) {
            warn(
              `registerTools could not register the tool \`${name}\`: ${String(error)}.`,
              'A second registerTools call with the same prefix takes a name already registered:',
              "call the first one's unregister, or pass another `prefix`.",
            )
          }
        })
    }
  }
  return () => controller.abort()
}
