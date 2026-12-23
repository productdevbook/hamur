import type {
  ChangeDetails,
  ControlledDefaults,
  ControlledKeys,
  ActionState,
  ControlledState,
  ChangeSource,
  ExtraOf,
  OptionDescriptors,
  OptionsOf,
  ReasonOf,
  ResolvedOptions,
  Simplify,
  TypeOf,
} from './options'
import type { Tracker } from './reactive'

/** How the renderer built the instance (rule 8): never sniffed from `document` or `window`. */
export interface PrimitiveHost {
  readonly env: 'server' | 'browser'
  /** The document the parts render into; only the binding runtime uses it. */
  readonly document?: Document | undefined
  /**
   * The id the renderer will render on a slot's part it has not registered yet (rule 13), or
   * `undefined`: a reference to a present, unregistered part resolves to it, so a renderer that
   * derives ids in render resolves a target rendered after its referrer.
   */
  readonly id?: ((slot: string, key: unknown) => string | undefined) | undefined
}

/** A state key read through `.is(key)` and `.has(key)` (rule 5). */
export interface KeyedInit<T> {
  readonly '~keyed': true
  readonly initial: T
}

export interface Keyed<T> {
  /** The whole value: every change of the key reaches the reader. */
  readonly value: T
  /** Whether the value is `key`: only a change of that answer reaches the reader. */
  is(key: unknown): boolean
  /** Whether the value (a `Set`, an array or a single value) holds `key`. */
  has(key: unknown): boolean
}

/** A state key holding another instance (`linked()`). */
export interface LinkedInit<P> {
  readonly '~linked': P
}

/** Another instance as a reader sees it: its state and options read through the reader's tracker. */
export interface Linked<P extends Primitive> {
  readonly instance: Instance<P>
  readonly state: PrimitiveState<P>
  readonly options: ResolvedOptions<PrimitiveOptions<P>>
}

/** The state as attribute functions, `present` and `state` read it. */
export type StateView<S> = {
  readonly [K in keyof S]: S[K] extends LinkedInit<infer P extends Primitive>
    ? Linked<P> | undefined
    : S[K] extends KeyedInit<infer T>
      ? Keyed<T>
      : S[K]
}
/** The state as `context.set` and `client` write it. */
export type StateValues<S> = {
  [K in keyof S]: S[K] extends LinkedInit<infer P extends Primitive>
    ? Instance<P> | undefined
    : S[K] extends KeyedInit<infer T>
      ? T
      : S[K]
}

export type StateOf<O, S> = Simplify<ControlledState<O> & StateView<S>>

export interface ChangeInit<Reason extends string, Extra> {
  reason: Reason
  event?: Event | undefined
  trigger?: Element | undefined
  /** Extra fields of the details (`preventUnmountOnClose`). */
  details?: Extra | undefined
  /**
   * The details of the change this one is part of (a checkbox's, which its group's value change
   * shares): passed to `on<Key>Change` in place of new ones, so a cancel stops both.
   */
  shared?: ChangeDetails | undefined
  /** A committed value (`opt.action(descriptor, 'committed')`): runs the key's `<key>CommittedAction` and writes nothing. */
  commit?: boolean | undefined
  /**
   * Runs with the details after `on<Key>Change` and before the write, unless canceled; canceling
   * here vetoes the write too (Toggle's group shares the details).
   */
  beforeWrite?: ((details: ChangeDetails) => void) | undefined
  /**
   * A change the user did not make (Tabs' fallback tab): it runs no `<key>ChangeAction`. `'reset'`
   * (a form's) also ends the one that runs, whose result would replace the value.
   */
  automatic?: boolean | 'reset' | undefined
  /**
   * Asked when this change's action has failed, before the value is rolled back: `true` keeps the
   * run pending until `rollBack` is called (Sortable List, until the drag in progress ends).
   */
  hold?: ((rollBack: () => void) => boolean) | undefined
}

/** What the `api` factory receives (rule 3). */
export interface Context<O, S> {
  readonly state: StateOf<O, S>
  readonly options: ResolvedOptions<O>
  readonly host: PrimitiveHost
  readonly source: ChangeSource
  /** Runs `on<Key>Change(value, details)`, then writes the value unless controlled or canceled. */
  change<K extends ControlledKeys<O>>(
    key: K,
    value: TypeOf<O[K]>,
    init: ChangeInit<ReasonOf<O[K]>, ExtraOf<O[K]>>,
  ): boolean
  /** Writes a key of `state(options)`. */
  set<K extends keyof S & string>(key: K, value: StateValues<S>[K]): void
  /** Runs `cleanup` when the instance is destroyed (at once if it already is). */
  own(cleanup: () => void): void
  /** A timer the instance's `destroy()` clears; returns its cancel. */
  timeout(fn: () => void, ms: number): () => void
  /**
   * Runs `fn` at each root commit the renderer reports (`instance.commit()`, rule 8), in one batch
   * with the other hooks; returns its removal. `instance.committed` tells whether one has come.
   */
  onCommit(fn: () => void): () => void
  /** The instance, for a nested instance's `scope`. */
  readonly instance: AnyInstance
}

export type AttrFn<St, Op, Pr> = (state: St, options: Op, props: Pr) => string | undefined

/** An escape: a record computed from state, with its attribute names declared (rule 4). */
export interface AttrNames<St = any, Op = any, Pr = any> {
  readonly '~names': readonly string[]
  readonly compute: (state: St, options: Op, props: Pr) => Record<string, string | undefined>
}

/** A typed id reference to another slot (rule 13). */
export interface AttrRef<Target extends string = string, St = any> {
  readonly '~ref': Target
  /** Every target of a reference to several parts, `~ref` first. */
  readonly '~refs'?: readonly Target[] | undefined
  readonly key?: ((state: St) => unknown) | undefined
  readonly when?: ((state: St, options: any, props: any) => boolean) | undefined
  readonly otherwise?: ((state: St, options: any, props: any) => string | undefined) | undefined
}

export type AttrEntry<St, Op, Pr> =
  | string
  | AttrFn<St, Op, Pr>
  | AttrNames<St, Op, Pr>
  | AttrRef<string, St>

export type AttrMap<St, Op, Pr> = Record<string, AttrEntry<St, Op, Pr>>

/** What `on`, `press` and `bind` receive. */
export interface PartContext<St = any, Op = any, Api = any, Pr = any> {
  /** The element; never `event.currentTarget`. */
  readonly el: Element
  readonly api: Api
  readonly state: St
  readonly options: Op
  readonly props: Pr
  /** Calls `fn` each time the renderer passes the part new props; returns the stop. */
  watchProps?(fn: () => void): () => void
}

export type OnMap<St, Op, Api, Pr> = {
  [E in keyof HTMLElementEventMap]?: (
    event: HTMLElementEventMap[E],
    context: PartContext<St, Op, Api, Pr>,
  ) => void
}

export interface SlotDef<
  St = any,
  Op = any,
  Api = any,
  P extends OptionDescriptors = OptionDescriptors,
  SS = unknown,
  A = AttrMap<St, Op, ResolvedOptions<P>>,
> {
  /** The part's own props, as option descriptors. */
  readonly props?: P | undefined
  readonly attrs?: A | undefined
  /** Attributes the binding runtime writes with no render (a highlight). */
  readonly live?: AttrMap<St, Op, ResolvedOptions<P>> | undefined
  readonly on?: OnMap<St, Op, Api, ResolvedOptions<P>> | undefined
  /** The activation: a click, and Enter or Space where the element is not a native button. */
  readonly press?:
    | ((context: PartContext<St, Op, Api, ResolvedOptions<P>>, event: Event) => void)
    | undefined
  readonly present?: ((state: St, options: Op, props: ResolvedOptions<P>) => boolean) | undefined
  /**
   * Whether the part mounts and unmounts as `present` turns, with no enter or exit styles and no
   * wait for its exit (two parts that take each other's place: Editable's Preview and Input).
   */
  readonly instant?: boolean | undefined
  readonly state?: ((state: St, options: Op, props: ResolvedOptions<P>) => SS) | undefined
  /** Work once the element is in the page; returns its cleanup. Never on the server. */
  readonly bind?:
    | ((el: Element, part: PartContext<St, Op, Api, ResolvedOptions<P>>) => void | (() => void))
    | undefined
  readonly '~slot'?: { state: SS; attrs: A; props: P }
}

/** Any slot, as the definition's slot record is constrained. */
export interface AnySlotDef {
  readonly props?: OptionDescriptors | undefined
  readonly attrs?: object | undefined
  readonly live?: object | undefined
  readonly on?: object | undefined
  readonly press?: Function | undefined
  readonly present?: Function | undefined
  readonly instant?: boolean | undefined
  readonly state?: Function | undefined
  readonly bind?: Function | undefined
}

export type SlotBuilder<St, Op, Api> = <
  const A extends AttrMap<St, Op, ResolvedOptions<P>>,
  P extends OptionDescriptors = {},
  SS = {},
>(
  def: SlotDef<St, Op, Api, P, SS, A>,
) => SlotDef<St, Op, Api, P, SS, A>

/** A renderer capability a behavior declares; each renderer implements it once (rule 6). */
export interface Capability {
  readonly name: string
  readonly [key: string]: unknown
}

/**
 * A part of a primitive (rule 6): options, state, api members, slots and slot fragments, merged
 * into the primitive by rule, and an optional renderer capability.
 */
export interface Behavior<O extends OptionDescriptors = {}, S = {}, A = {}, SL = {}> {
  readonly name: string
  readonly options?: O | undefined
  readonly state?: ((options: any) => S) | undefined
  readonly api?: ((context: Context<any, any>) => A) | undefined
  /** Fragments merged into the slots of these names; a name the primitive lacks adds a slot. */
  readonly slots?: SL | undefined
  readonly capability?: Capability | undefined
}

export type AnyBehavior = Behavior<any, any, any, any>

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
  value: infer I,
) => void
  ? I
  : never
type Part<B, Key extends 'o' | 's' | 'a' | 'sl'> =
  B extends Behavior<infer O, infer S, infer A, infer SL> ? { o: O; s: S; a: A; sl: SL }[Key] : {}
// A tuple is merged one behavior at a time: as a union, `{}` (`pressable`'s state) would absorb
// `{ parent: P }` before the intersection.
type Merged<
  B extends readonly AnyBehavior[],
  Key extends 'o' | 's' | 'a' | 'sl',
> = B extends readonly [infer H, ...infer T extends readonly AnyBehavior[]]
  ? Part<H, Key> & Merged<T, Key>
  : B extends readonly []
    ? {}
    : [B[number]] extends [never]
      ? {}
      : UnionToIntersection<
          B[number] extends Behavior<infer O, infer S, infer A, infer SL>
            ? { o: O; s: S; a: A; sl: SL }[Key]
            : never
        >

export type BehaviorOptions<B extends readonly AnyBehavior[]> = Merged<B, 'o'>
export type BehaviorState<B extends readonly AnyBehavior[]> = Merged<B, 's'>
export type BehaviorApi<B extends readonly AnyBehavior[]> = Merged<B, 'a'>
export type BehaviorSlots<B extends readonly AnyBehavior[]> = Merged<B, 'sl'>

export interface Definition<
  O extends OptionDescriptors,
  S,
  A,
  SL,
  B extends readonly AnyBehavior[] = [],
  AO = O & BehaviorOptions<B>,
  AS = S & BehaviorState<B>,
> {
  readonly name: string
  readonly options?: O | undefined
  /** Behaviors, merged in this order (rule 6). */
  readonly uses?: B | undefined
  /** The state keys besides the controlled ones, with their initial values (rule 2). */
  readonly state?: ((options: ResolvedOptions<AO>) => S) | undefined
  readonly api?: ((context: Context<AO, AS>) => A) | undefined
  /**
   * Whether an instance starts asleep (rule 12): its parts render the initial values and nothing
   * else is built until its first event, api call, or options for which this returns false.
   */
  readonly asleep?: ((options: ResolvedOptions<AO> & ControlledDefaults<AO>) => boolean) | undefined
  /** What an agent may do (rule 15); a primitive without it offers no action. */
  readonly agent?: AgentField<NoInfer<AO>, NoInfer<A & BehaviorApi<B>>> | undefined
  /**
   * State known only in the browser (the platform, a measured value), applied once after the
   * renderer reports hydration (rule 10).
   */
  readonly client?:
    | ((state: StateOf<AO, AS>, host: PrimitiveHost) => Partial<StateValues<AS>>)
    | undefined
  readonly slots?:
    | ((slot: SlotBuilder<StateOf<AO, AS>, ResolvedOptions<AO>, A & BehaviorApi<B>>) => SL)
    | undefined
}

type RefTargets<SL> = {
  [K in keyof SL]: SL[K] extends { readonly '~slot'?: { attrs: infer A } }
    ? { [N in keyof A]: A[N] extends AttrRef<infer T> ? T : never }[keyof A]
    : never
}[keyof SL]

/** Fails the definition when a `ref` names a slot the primitive does not have (rule 13). */
export type CheckRefs<SL> = [Exclude<RefTargets<SL>, keyof SL>] extends [never]
  ? unknown
  : { readonly slots: { readonly 'ref names a missing slot': Exclude<RefTargets<SL>, keyof SL> } }

/**
 * An agent action (rule 15): a controlled option key (the action `set<Key>`, its argument typed by
 * the descriptor) or an api member with the option keys that type its arguments.
 */
export type AgentAction<O, A> =
  | ControlledKeys<O>
  | { readonly call: keyof A & string; readonly args: readonly (keyof O & string)[] }

export interface AgentField<O, A> {
  readonly actions: readonly AgentAction<O, A>[]
}

/** A slot as the kernel keeps it once the definition is merged. */
export interface SlotRecord {
  readonly name: string
  readonly props: OptionDescriptors
  readonly attrs: Record<string, AttrEntry<any, any, any>>
  /** Every attribute name the slot writes, known without evaluating it. */
  readonly names: readonly string[]
  readonly live: Record<string, AttrEntry<any, any, any>>
  readonly liveNames: readonly string[]
  readonly on: Record<string, ((event: any, context: PartContext) => void)[]>
  readonly press: ((context: PartContext, event: Event) => void)[]
  readonly present: ((state: any, options: any, props: any) => boolean)[]
  /** `SlotDef.instant` of any definition merged into the slot. */
  readonly instant: boolean
  readonly state: ((state: any, options: any, props: any) => object)[]
  readonly bind: ((el: Element, part: PartContext) => void | (() => void))[]
}

export interface Primitive<O = any, S = any, A = any, SL = any> {
  readonly name: string
  /** Every option descriptor, the behaviors' merged in. */
  readonly options: OptionDescriptors
  readonly slots: { readonly [K in keyof SL]: SlotRecord }
  /** The capabilities the behaviors declared, by name. */
  readonly capabilities: Readonly<Record<string, Capability>>
  /** What `extend` merges again (rule 14). */
  readonly definition: Definition<any, any, any, any, readonly AnyBehavior[]>
  readonly '~types'?: { options: O; state: S; api: A; slots: SL }
}

type TypesOf<P> = P extends { readonly '~types'?: infer T } ? NonNullable<T> : never
export type PrimitiveOptions<P> = TypesOf<P> extends { options: infer O } ? O : never
export type PrimitiveState<P> =
  TypesOf<P> extends { options: infer O; state: infer S } ? StateOf<O, S> & ActionState<O> : never
export type PrimitiveStateInit<P> = TypesOf<P> extends { state: infer S } ? S : never
export type PrimitiveApi<P> = TypesOf<P> extends { api: infer A } ? A : never
export type PrimitiveSlots<P> = TypesOf<P> extends { slots: infer SL } ? SL : never
export type SlotName<P> = keyof PrimitiveSlots<P> & string
export type SlotStateOf<P, K extends SlotName<P>> =
  PrimitiveSlots<P>[K] extends SlotDef<any, any, any, any, infer SS, any> ? SS : never
export type SlotPropsOf<P, K extends SlotName<P>> =
  PrimitiveSlots<P>[K] extends SlotDef<any, any, any, infer PP, any, any> ? OptionsOf<PP> : never

/** What a renderer gets from evaluating a part (rule 5). */
export interface PartResult<SS = unknown> {
  readonly attrs: Record<string, string | undefined>
  readonly present: boolean
  readonly state: SS
}

export interface PresenceBinding {
  exit(): void
  cancel(): void
}

export interface PartHandle<SS = unknown> {
  readonly slot: SlotRecord
  readonly key: unknown
  /**
   * The props of the part's last evaluation, defaults filled, read without tracking: the props the
   * renderer last rendered it with, for work the part's api does outside an evaluation.
   */
  readonly props: Readonly<Record<string, unknown>> | undefined
  /** Evaluates `attrs`, `present` and `state` with explicit arguments; reads nothing else. */
  evaluate(props?: Record<string, unknown>, tracker?: Tracker): PartResult<SS>
  /**
   * Registers the part's id, the author's `id` winning over the generated one, so references to
   * the slot name it (rule 13); returns the unregister.
   */
  register(id: string | undefined): () => void
  /**
   * The binding runtime's hold on a keyed part while its element is bound; returns the release.
   * A microtask after the last hold on a key is released, the instance forgets the key: the
   * parts, the keyed state cells and the unregistered ids it made for it, those no watch reads.
   * A part a renderer still keeps goes back in its slot's map when it is evaluated again.
   */
  retain(): () => void
  /**
   * The binding runtime's hold on the part's presence: when `present` turns false on a bound part,
   * `exit()` runs and the part stays present until `exited()`; `cancel()` runs if it turns true
   * again first. Returns the release.
   */
  bindPresence(binding: PresenceBinding): () => void
  /** Ends the exit `bindPresence` started: the part is evaluated again, absent. */
  exited(): void
  /** Evaluates the `live` map. */
  live(props?: Record<string, unknown>, tracker?: Tracker): Record<string, string | undefined>
  /**
   * Evaluates the part now and again when what its last evaluation read changes, at most once per
   * update. While the instance is asleep it joins the wake list and builds nothing.
   */
  watch(
    getProps: () => Record<string, unknown> | undefined,
    onResult: (result: PartResult<SS>) => void,
  ): () => void
}

export interface Instance<P extends Primitive = Primitive> {
  readonly primitive: P
  readonly host: PrimitiveHost
  /** The current state, read without tracking. */
  readonly state: PrimitiveState<P>
  readonly options: ResolvedOptions<PrimitiveOptions<P>>
  /** Built on first use. */
  readonly api: PrimitiveApi<P>
  readonly destroyed: boolean
  /**
   * Changes with every write to the state and the options: what an untracked read derived stays
   * current while it is unchanged.
   */
  readonly version: number
  /** False while asleep (rule 12); an instance never falls asleep again. */
  readonly awake: boolean
  /** Wakes an asleep instance: in the browser its api is built, then the wake list, in order. */
  wake(): void
  /** Runs `fn` now if awake, else when the instance wakes; returns its cancel. */
  whenAwake(fn: () => void): () => void
  /**
   * The api over a context whose changes carry `source` (rule 15); its `~change` is the context's
   * `change`, which the agent bridge's `set<Key>` actions call.
   */
  as(source: ChangeSource): PrimitiveApi<P>
  /**
   * The renderer keeps the instance once mounted (never on the server): the registry announces it
   * to the watchers (rule 15) until `destroy()`.
   */
  keep(): void
  /** Writes the options the renderer received; a key left out is `undefined`. */
  update(options: OptionsOf<PrimitiveOptions<P>>): void
  part<K extends SlotName<P>>(
    slot: K,
    props?: Record<string, unknown>,
  ): PartHandle<SlotStateOf<P, K>>
  /** The state and options as an evaluation reads them, bound to `tracker`. */
  view(tracker: Tracker | undefined): {
    readonly state: PrimitiveState<P>
    readonly options: ResolvedOptions<PrimitiveOptions<P>>
  }
  /** Runs `fn` with the instance's reactivity: tracked and re-run on change. */
  watch(fn: (tracker: Tracker | undefined) => void): () => void
  batch<T>(fn: () => T): T
  /**
   * Notifies the watchers of the writes so far, inside a batch too: a renderer's synchronous
   * render (React's `flushSync`) then shows them before the batch ends.
   */
  settle(): void
  /** Runs `cleanup` on `destroy()` (at once if destroyed): a nested instance's scope. */
  own(cleanup: () => void): void
  /** The renderer reports hydration: applies the `client` stage, once (rule 10). */
  hydrated(): void
  /**
   * The renderer reports a root commit (rule 8): a pass of the root is on the DOM with the parts of
   * that pass bound. Runs the `onCommit` hooks in one batch, in the browser on an awake instance.
   */
  commit(): void
  /** Whether the renderer has reported a root commit in the browser. */
  readonly committed: boolean
  /** Releases the instance's timers, nested instances and cleanups, synchronously (rule 8). */
  destroy(): void
}

export type AnyInstance = Instance<Primitive>
