/**
 * A component's sample tree (BN-626): which part sits in which, how many times, and what text it
 * holds. Data no renderer reads, exported as `<camel id>Tree` beside `<camel id>Docs`, so a bundle
 * that does not import it drops it. The neutral test layer builds the server HTML of each state
 * from it (`tests/ui/src/ssr-html/tree.ts`); a state's props are named `names`
 * below.
 */
export interface PartTree {
  /** The component the plain part names are read from (`Switch` for `Root`). */
  readonly component: string
  readonly root: PartNode
}

/**
 * A condition on the state: `name` holds while the name is truthy, `name?` while it is given (not
 * undefined), `name[]` while it is an array, `name=text` while its value reads as `text`; a leading
 * `!` negates it, and `a|b` holds while either does. A list holds while each of its conditions
 * does. A name that starts with `$` is a value of the enclosing `fn` (`$item`, or `$entry.type`
 * for a field of it).
 */
export type PartWhen = string | readonly string[]

export interface PartNode {
  /**
   * `Root`: a part of the component; `Field.Root`: a part of another component; `RadioGroup`:
   * another component; `div`: an element.
   */
  readonly part: string
  /** Props the part always takes. */
  readonly props?: Readonly<Record<string, unknown>>
  /**
   * The state's props go to this part, except the names the tree reads; with a prop name, they go
   * as that prop's object, over the object `props` gives for it.
   */
  readonly options?: true | string
  /**
   * Props read from the state: a name gives its value as it is, `{ when, value, otherwise }` gives
   * `value` while `when` holds and `otherwise` (not given when absent) else, `{ from, ... }` a
   * value made from a name's (`PartDerived`).
   */
  readonly bind?: Readonly<Record<string, string | PartCondition | PartDerived>>
  /** Props given a function that does nothing: always (`true`) or while a condition holds. */
  readonly handlers?: Readonly<Record<string, true | PartWhen>>
  /**
   * Props given a function of one argument while `when` holds: it returns `template` with `$0`
   * (a string that is exactly `$0` stands for the argument itself, any other for its text) in it,
   * at any depth of a list or an object, or the entry of `map` the argument's text names.
   */
  readonly calls?: Readonly<
    Record<
      string,
      {
        readonly template?: unknown
        readonly map?: Readonly<Record<string, unknown>>
        readonly when?: PartWhen
      }
    >
  >
  /** An element the part renders as (its `render` prop): `element` with `props`, while `when` holds. */
  readonly render?: {
    readonly element: string
    readonly props?: Readonly<Record<string, unknown>>
    readonly when?: PartWhen
  }
  /**
   * The children are one function of `args` (names starting with `$`), which the part calls; no
   * children while `when` fails.
   */
  readonly fn?: { readonly args: readonly string[]; readonly when?: PartWhen }
  /**
   * The node once for each entry of the first of these names the state gives (a list; a `$` name
   * reads the enclosing `fn`'s value or entry instead), the entry as `$item` (or `as`) and its
   * position as `$index`.
   */
  readonly each?: readonly string[]
  /** The name `each` gives its entry, a `$` name (`$week`), where a node inside another `each` reads both. */
  readonly as?: string
  /** The plain part names of this node's descendants are this component's (a picker's Calendar). */
  readonly scope?: string
  /** The node is rendered only while this condition holds. */
  readonly when?: PartWhen
  /** Rendered in place of its parent when the parent's `when` does not hold. */
  readonly keep?: true
  /**
   * The node this many times, or the state's value of this name times, or of the first of these
   * names the state gives, else once; its position is `$index`.
   */
  readonly repeat?: number | string | readonly string[]
  readonly children?: readonly PartChild[]
}

export interface PartCondition {
  readonly when: PartWhen
  readonly value: unknown
  readonly otherwise?: unknown
}

/**
 * The state's value of `from`, not given while it is not: as `{ [as]: value, ...with }` when `as`
 * is named, and while `list` holds as a list (`[value]`, `[]` for null).
 */
export interface PartDerived {
  readonly from: string
  readonly as?: string
  readonly with?: Readonly<Record<string, unknown>>
  readonly list?: PartWhen
  /** Given when the state does not give `from`; a `PartCondition` gives the value it holds for. */
  readonly default?: unknown
  /** Not given at all (no key) while the state does not give `from`, where the prop would be `undefined`. */
  readonly omit?: true
  /** The value as this text, `$0` standing for it (`#$0`). */
  readonly format?: string
  /** Each name of a list as a file of that name. */
  readonly files?: true
}

/**
 * A part, a text, a text shown while a condition holds, or a text read from `$` names (several
 * are laid into `template` as `$0`, `$1`).
 */
export type PartChild =
  | PartNode
  | string
  | { readonly text: string; readonly when: PartWhen }
  | { readonly read: string | readonly string[]; readonly template?: string }

/** The name one condition reads. */
export const conditionName = (condition: string): string =>
  condition.replace(/^!/, '').replace(/(\?|\[\]|=.*)$/, '')

/** The names a condition reads, a `$` name's first segment excluded (it is the `fn`'s, not the state's). */
export const conditionNames = (condition: string): string[] =>
  condition
    .split('|')
    .map(conditionName)
    .filter((name) => name && !name.startsWith('$'))

/** The names a tree reads from the state (`when`, `bind` and `handlers`), in the order it reads them. */
export function treeNames(tree: PartTree): string[] {
  const names: string[] = []
  const add = (when: PartWhen | true | undefined) => {
    if (when === undefined || when === true) return
    for (const condition of typeof when === 'string' ? [when] : when) {
      for (const name of conditionNames(condition)) if (!names.includes(name)) names.push(name)
    }
  }
  const visit = (child: PartChild) => {
    if (typeof child === 'string' || 'read' in child) return
    add(child.when)
    if ('text' in child) return
    for (const value of Object.values(child.bind ?? {})) {
      if (typeof value === 'string') add(value)
      else if ('from' in value) {
        add(value.from)
        add(value.list)
        if (typeof value.default === 'object' && value.default && 'when' in value.default) {
          add((value.default as PartCondition).when)
        }
      } else add(value.when)
    }
    for (const value of Object.values(child.handlers ?? {})) add(value)
    for (const value of Object.values(child.calls ?? {})) add(value.when)
    add(child.render?.when)
    add(child.fn?.when)
    for (const name of child.each ?? []) add(name)
    child.children?.forEach(visit)
  }
  visit(tree.root)
  return names
}
