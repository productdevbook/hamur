/**
 * The state space `scripts/ui/ssr-html/ssr-html.ts` renders per component (BN-440, BN-452). The space
 * of a component is read from its primitive's option descriptors by `ssr-html-derive.ts`; what a
 * descriptor cannot say is its residue below (the sample values of a string, number or other value
 * option are the primitive module's `<camel id>Samples`, BN-625):
 *   - `modes`: an exclusive `value` and `defaultValue` pair of two options that are no controlled
 *     key, over their samples,
 *   - `options`: the sample values of a prop that is no option of the primitive,
 *   - `switches`: the booleans of a hand-written markup builder that are no option (`field`,
 *     `itemDisabled`, a part's `keepMounted`), for an id whose part tree is still a builder in
 *     `tests/ui/src/ssr-html/builders.tsx`; an id whose primitive module exports
 *     `<camel id>Tree` (BN-626) gets them from the names the tree reads,
 *   - `fixed`: props every state has,
 *   - `skip`: options of the primitive the space leaves out, with the reason.
 * The state list is every combination of one alternative of each group.
 */
import { deriveSpace } from './ssr-html-derive'
import type { Residue } from './ssr-html-derive'
import type { Framework } from './ssr-html'

export interface Alternative {
  name: string
  props: Record<string, unknown>
}

export interface StateSpace {
  /** Props every state has. */
  fixed: Record<string, unknown>
  /** A state takes one alternative of every group. */
  groups: Alternative[][]
  /**
   * Groups varied one at a time: each alternative that gives a value, beside every alternative of
   * the first group and the first alternative of the others.
   */
  single?: Alternative[][]
  /**
   * The frameworks that render the component from its primitive, when not all five do yet; the
   * others are not rendered for it until they move.
   */
  frameworks?: Framework[]
  /**
   * States a framework does not render, since its package has no spelling for them (a children
   * function on web): reported with the reason, and compared among the other frameworks only.
   * With `value`, only the states whose `prop` is that value.
   */
  unrendered?: { framework: Framework; prop: string; value?: unknown; reason: string }[]
}

/**
 * A server-HTML difference that is intended. In the states it matches (all when `states` is
 * absent), the framework's `attribute` takes the value the other frameworks render. It is
 * reported with its reason, and a run in which it matches nothing fails as stale.
 */
export interface KnownDivergence {
  framework: Framework
  attribute: string
  /**
   * The tag of an element the framework does not render: the others' elements of this tag that
   * have `attribute` (a hidden input's `aria-hidden`) are left out of the comparison.
   */
  element?: string
  /**
   * The tag of an element only the framework renders: its own elements of this tag that have
   * `attribute` (an absent web part's `hidden`), with their content, are left out of the comparison.
   */
  extra?: string
  /** With `extra`: only the elements that carry no other attribute (an absent part's bare `hidden`). */
  alone?: boolean
  states?: (state: State) => boolean
  reason: string
}

/**
 * A log hydrating a state intends to write (a development error for an input the component
 * rejects). In the states it covers it is reported with its reason; any other log, or this one in
 * another state, still fails.
 */
export interface ExpectedLog {
  match: RegExp
  states: (state: State) => boolean
  reason: string
}

const GROUP_LINK =
  "a web item links its group's instance when it binds, after its first write (the ungrouped item's); the roving focus then gives an item the tab stop, as the five's effects do after hydrating. The attributes it ends with are the server's but the tab stop"

const ROVING_STOP =
  'the items register with the roving focus when they bind: the index each one gets and the tab stop are written then, as the five do in their effects after hydrating'

export const expectedLogs: Record<string, ExpectedLog[]> = {
  'availability-grid': [
    {
      match: /^hamur-availability-grid-grid-header: the upgrade wrote style again$/,
      states: (state) => state.props.readOnly !== true && state.props.disabled !== true,
      reason:
        "the parser moves the parts written inside the `<table>` out before it, so the Grid takes its GridHeader for the table and writes its gesture style beside the header's own `display: contents`; a page writes the `<table>` empty",
    },
  ],
  'message-thread': [
    {
      match: /^hamur-message-thread-viewport: the upgrade wrote style again$/,
      states: (state) => state.props.following !== false && state.props.defaultFollowing !== false,
      reason:
        "a following thread sets `overflow-anchor: none` on its Viewport's inline style when it binds, beside the author's styles, as the five do in their effects after hydrating",
    },
    {
      match: /^button: the upgrade wrote data-starting-style again$/,
      states: (state) => state.props.following === false || state.props.defaultFollowing === false,
      reason:
        'JumpToEnd, present while the end is released, starts its transition when it binds, which the five do in their effects after hydrating',
    },
    {
      match: /^hamur-message-thread-message: the upgrade wrote (aria-labelledby|tabindex) again$/,
      states: () => true,
      reason:
        'a Message is named by its Author and Time once they bind and take their ids, and the newest one takes the tab stop then, as the five do in their effects after hydrating',
    },
  ],
  log: [
    {
      match: /^hamur-log-viewport: the upgrade wrote style again$/,
      states: (state) => state.props.following !== false && state.props.defaultFollowing !== false,
      reason:
        "a following log sets `overflow-anchor: none` on its Viewport's inline style when it binds, beside the author's styles, as the five do in their effects after hydrating",
    },
    {
      match: /^button: the upgrade wrote data-starting-style again$/,
      states: (state) => state.props.following === false || state.props.defaultFollowing === false,
      reason:
        'JumpToEnd, present while the end is released, starts its transition when it binds, which the five do in their effects after hydrating',
    },
  ],
  'emoji-picker': [
    {
      match: /^hamur-emoji-picker-list: the upgrade measured a shorter list$/,
      states: ({ props }) =>
        props.selectable === true && props.disabled === true && props.virtualized === true,
      reason:
        'the virtualized list replaces its estimated minimum height with measured row heights',
    },
    {
      match: /^[\w-]+: the upgrade wrote id again$/,
      states: () => true,
      reason: 'the browser assigns the cells their client ids as they bind',
    },
    {
      match: /^button: the upgrade wrote data-starting-style again$/,
      states: (state) => state.props.search !== undefined,
      reason:
        'the Clear button, present once there is a search, starts its transition when it binds, which the five do in their effects after hydrating',
    },
  ],
  sticky: [
    {
      match: /^Base UI: Sticky: `revealTarget` gives no element/,
      states: (state) => state.props.revealTarget === null,
      reason:
        'a `revealTarget` of `null` has no element to wait for, which the development warning says',
    },
    {
      match: /^hamur-sticky: the upgrade wrote style again$/,
      states: () => true,
      reason:
        'the server writes no `style`; the layer writes its variables there when it binds, and `position: relative`, which it restores, to measure where the element would be',
    },
  ],
  'save-bar': [
    {
      match: /^hamur-save-bar-bar: the upgrade wrote style again$/,
      states: () => true,
      reason:
        'the server writes no `style`; the layer writes its variables there when it binds, and `position: relative`, which it restores, to measure where the element would be',
    },
    {
      match: /^hamur-save-bar-bar: the upgrade wrote (inert|data-hidden) again$/,
      states: (state) => state.props.dirty === true,
      reason: 'the Bar is shown once it binds, as the five show it in their effects after hydrating',
    },
  ],
  header: [
    {
      match: /^hamur-header: the upgrade wrote style again$/,
      states: () => true,
      reason:
        'the server writes no `style`; the layer writes its variables there when it binds, and `position: relative`, which it restores, to measure where the element would be',
    },
  ],
  'swipe-actions': [
    {
      match: /^hamur-swipe-actions: the upgrade wrote style again$/,
      states: () => true,
      reason:
        'the server writes no `style` on the Root; the offset, size and progress variables are measured when it binds, which the five do in their effects after hydrating',
    },
  ],
  toggle: [
    {
      match: /^button: the upgrade wrote (tabindex|aria-disabled|aria-pressed|data-pressed) again$/,
      states: (state) => state.props.group === true,
      reason: GROUP_LINK,
    },
    {
      match:
        /^Base UI: A component that acts as a button expected a non-<button> because the `nativeButton` prop is false\./,
      states: (state) => state.props.nativeButton === false,
      reason:
        'the builder renders a `<button>`, so `nativeButton` false is in the state space on purpose; the Button rules report it in development in every framework',
    },
  ],
  'toggle-group': [
    {
      match:
        /^button: the upgrade wrote (tabindex|disabled|aria-disabled|data-disabled|aria-pressed|data-pressed) again$/,
      states: () => true,
      reason: GROUP_LINK,
    },
  ],
  toolbar: [
    {
      match: /^(button|a): the upgrade wrote tabindex again$/,
      states: () => true,
      reason: ROVING_STOP,
    },
    {
      match: /^button: the upgrade wrote disabled again$/,
      states: (state) =>
        (state.props.disabled === true || state.props.itemDisabled === true) &&
        state.props.focusableWhenDisabled !== true,
      reason:
        "a natively disabled Toolbar button (its own or its Toolbar's `disabled`, without `focusableWhenDisabled`) writes `disabled` again when it registers with the roving focus, after its first write; it ends with the server's attribute",
    },
  ],
  tabs: [
    {
      match:
        /^(button: the upgrade wrote tabindex|hamur-tabs-panel: the upgrade wrote data-index) again$/,
      states: () => true,
      reason: ROVING_STOP,
    },
    {
      match:
        /^hamur-tabs-(indicator|panel): the upgrade wrote (style|hidden|data-starting-style) again$/,
      states: () => true,
      reason:
        'the Indicator measures the active tab once it binds and the panels start their transition, which the five do in their effects after hydrating',
    },
    {
      match:
        /^(button: the upgrade wrote aria-selected|hamur-tabs-panel: the upgrade wrote (hidden|inert|data-hidden|tabindex)) again$/,
      states: (state) => state.props.value === undefined && state.props.defaultValue === undefined,
      reason:
        'with no value the server renders no tab selected; the client selects the first enabled tab once the tabs register, as the five do after hydrating',
    },
  ],
  'section-nav': [
    {
      match: /^hamur-section-nav-indicator: the upgrade wrote (style|hidden) again$/,
      states: () => true,
      reason:
        'the Indicator measures the active Link once it binds, which the five do in their effects after hydrating',
    },
  ],
  'alphabet-index': [
    {
      match:
        /^(hamur-alphabet-index-section|button): the upgrade wrote (tabindex|aria-current|data-active) again$/,
      states: (state) => state.props.value === 'C',
      reason:
        "a web `value` is the first value only, so the frame after binding marks the Section at the top, A, where the five keep the app's",
    },
  ],
  'wheel-picker': [
    {
      match: /^hamur-wheel-picker-column-label: the upgrade wrote id again$/,
      states: () => true,
      reason: "a ColumnLabel's id is its element's generated key, as a Carousel Slide's is",
    },
  ],
  'loading-overlay': [
    {
      match: /^hamur-loading-overlay-overlay: the upgrade wrote hidden again$/,
      states: (state) => state.props.keepMounted === true && !state.props.loading,
      reason:
        'a kept Overlay that is not shown writes the `hidden` the server wrote again when it binds',
    },
  ],
  repeater: [
    {
      match: /^hamur-repeater-instructions: the upgrade wrote hidden again$/,
      states: () => true,
      reason: 'the hidden Instructions write the `hidden` the server wrote again when they bind',
    },
  ],
  stories: [
    {
      match: /^hamur-stories-item: the upgrade wrote hidden again$/,
      states: () => true,
      reason:
        'an Item that is not the current one writes the `hidden` the server wrote again when it binds',
    },
  ],
  'zoomable-view': [
    {
      match: /^hamur-zoomable-view-instructions: the upgrade wrote hidden again$/,
      states: () => true,
      reason: 'the instructions, always hidden, write the `hidden` the server wrote again when they bind',
    },
  ],
  accordion: [
    {
      match: /^(button|hamur-accordion-item(-header|-panel)?): the upgrade wrote data-index again$/,
      states: () => true,
      reason: ROVING_STOP,
    },
    {
      match: /^hamur-accordion-item-panel: the upgrade wrote hidden again$/,
      states: (state) => state.props.hiddenUntilFound === true,
      reason:
        'the server writes the boolean `hidden` the slot gives, as the five do; a closed `hiddenUntilFound` panel sets `hidden="until-found"` when it binds, which the five do on the client too',
    },
  ],
  'scroll-area': [
    {
      match: /^hamur-scroll-area-scrollbar: the upgrade wrote data-starting-style again$/,
      states: (state) => state.props.keepMounted === true,
      reason:
        'a kept-mounted scrollbar starts its transition when it binds, which the five do in their effects after hydrating',
    },
  ],
  'overflow-list': [
    {
      match:
        /^hamur-overflow-list-(?:item: the upgrade removed the item|indicator: the upgrade removed the indicator) marker$/,
      states: ({ props }) => props.renderBeforeHydration === true,
      reason: 'the prehydration markers are removed when the controller takes over layout',
    },
    {
      match: /^hamur-overflow-list-item: the upgrade revealed an item for measurement$/,
      states: ({ props }) => typeof props.maxVisibleItems === 'number',
      reason:
        'the controller must measure the unpinned items hidden by the server cap before deciding which fit',
    },
    {
      match: /^hamur-overflow-list-indicator: the upgrade wrote data-hidden-count again$/,
      states: () => true,
      reason:
        'the controller measures the row once the Root and its Items bind and writes the hidden count, as the five do in their effects after hydrating',
    },
  ],
  timer: [
    {
      match: /^([\w-]+: the upgrade wrote data-idle|button: the upgrade wrote aria-label) again$/,
      states: (state) => state.props.autoStart === true,
      reason:
        "`autoStart` starts the run once the Root binds: the parts leave `data-idle` and the toggle Trigger's name becomes Pause, as the five's effects do after hydrating",
    },
  ],
  'segment-group': [
    {
      match:
        /^hamur-segment-group-item: the upgrade wrote (tabindex|aria-checked|aria-disabled|data-checked|data-unchecked|data-disabled|data-readonly|data-orientation|data-composite-item-active) again$/,
      states: () => true,
      reason: GROUP_LINK,
    },
    {
      match:
        /^hamur-segment-group-indicator: the upgrade wrote (style|hidden|data-starting-style) again$/,
      states: () => true,
      reason:
        'the Indicator measures the checked Item once it binds and starts its transition, which the five do in their effects after hydrating',
    },
  ],
  pagination: [
    {
      match: /^(button|a): the upgrade wrote tabindex again$/,
      states: (state) => state.props.roving === true,
      reason: ROVING_STOP,
    },
    {
      match: /^(button|a): the upgrade wrote data-starting-style again$/,
      states: (state) => state.props.unknown !== true,
      reason:
        'the Last control, present once the total is known, starts its transition when it binds, which the five do in their effects after hydrating',
    },
  ],
  collapsible: [
    {
      match: /^hamur-collapsible-panel: the upgrade wrote hidden again$/,
      states: (state) =>
        state.props.hiddenUntilFound === true && !state.props.open && !state.props.defaultOpen,
      reason:
        'the server writes the boolean `hidden` the slot gives, as the five do; a closed `hiddenUntilFound` panel sets `hidden="until-found"` when it binds, which the five do on the client too',
    },
  ],
  'qr-code': [
    {
      match:
        /^Base UI: A QR Code overlay covers modules of a symbol encoded at error correction level /,
      states: (state) => state.props.overlay === true && state.props.boostErrorCorrection === false,
      reason:
        'an overlay on a symbol whose level is not raised (`boostErrorCorrection` false, level M or below) is in the state space on purpose; QrCode reports it in development in every framework',
    },
    {
      match: /^Base UI: QR Code cannot encode a value of \d+ bytes at error correction level /,
      states: (state) => typeof state.props.value === 'string' && state.props.value.length > 2000,
      reason:
        'the overflow state (a value too long for any version) is in the state space on purpose; QrCode reports it in development in every framework',
    },
  ],
  tree: [
    {
      match: /^Base UI: <Tree\.Root cascade> has no effect without `multiple`\./,
      states: (state) => state.props.cascade === true && state.props.multiple !== true,
      reason:
        'the states with `cascade` and no `multiple` are in the state space on purpose; the primitive warns about them in development, once per process, when the first of them hydrates',
    },
  ],
  'tag-group': [
    {
      match: /^Base UI: <TagGroup\.TagRemove> is rendered but <TagGroup\.Root> has no `onRemove`\./,
      states: (state) => state.props.onRemove !== true && state.props.empty !== true,
      reason:
        'the states with a TagRemove and no `onRemove` on the Root are in the state space on purpose; the primitive warns about them in development, once per process, when the first of them hydrates',
    },
  ],
  stepper: [
    {
      match:
        /^(button|a|hamur-stepper-item|hamur-stepper-panel|hamur-stepper-title-state): the upgrade wrote (href|aria-disabled|aria-selected|aria-current|data-disabled|data-hidden|hidden|inert|tabindex|style|data-starting-style) again$/,
      states: () => true,
      reason:
        "the steps register with the Root when they bind: each step's position, the current one, what can be reached and the Panels' visibility are written then, and a shown Panel starts its transition, as the five do in their effects after hydrating",
    },
    {
      match:
        /^Base UI: <Stepper\.Root> value 0 matches no <Stepper\.Item>, so no step is current\. Pass the `value` of one of the Items\.$/,
      states: (state) => 'defaultValue' in state.props && state.props.defaultValue === undefined,
      reason:
        'an uncontrolled Root without a defaultValue starts at 0, which no Item carries (the Items have string values); the state is in the space on purpose and Stepper reports it in development in every framework',
    },
    {
      match:
        /^Base UI: <Stepper\.Root> value nowhere matches no <Stepper\.Item>, so no step is current\. Pass the `value` of one of the Items\.$/,
      states: (state) => state.props.defaultValue === 'nowhere',
      reason:
        'the defaultValue `nowhere` matches no Item on purpose, to cover a Root with no current step; Stepper reports it in development in every framework',
    },
    {
      match:
        /^Base UI: <Stepper\.Root pattern="tabs"> has `getStepHref`\. A tab cannot be a link, so the Triggers stay buttons\. Use pattern="list" for steps that are pages\.$/,
      states: (state) => state.props.pattern === 'tabs' && state.props.href === true,
      reason:
        'the pattern="tabs" with getStepHref state is in the space on purpose; Stepper reports it in development in every framework and keeps the Triggers as buttons',
    },
  ],
  marquee: [
    {
      match:
        /^Base UI: Marquee: the content moves for more than five seconds but no Marquee\.PlayControl is rendered/,
      states: (state) => 'defaultPlaying' in state.props && state.props.control === false,
      reason:
        'an uncontrolled Root with no PlayControl is in the space on purpose; the controller reports it in development from a timer it starts when the Root mounts, in every framework, and the Vue, Svelte, Angular and Solid columns are still mounted when it fires',
    },
  ],
  slider: [
    {
      match: /^hamur-slider-(thumb|indicator): the upgrade wrote style again$/,
      states: (state) =>
        state.props.orientation === 'vertical' &&
        String(state.props.thumbAlignment).startsWith('edge'),
      reason:
        "an inset thumb is measured once its part upgrades, the client side the five run in an effect after hydrating; only the vertical states measure, since the unstyled control is inline: its width is 0, which the measurement skips, and its height is the line's",
    },
    {
      match: /^hamur-slider-value: the upgrade wrote for again$/,
      states: (state) => Array.isArray(state.props.value ?? state.props.defaultValue),
      reason:
        "a range's thumbs register one at a time as they upgrade, and the Value's `for` names each one's input as it does (the server template has none: the inputs' ids derive from the Field's)",
    },
  ],
  'focus-trap': [
    {
      match: /^hamur-focus-trap-(before|after)-guard: the upgrade wrote data-starting-style again$/,
      states: (state) => (state.props.active ?? state.props.defaultActive) === true,
      reason:
        "an active trap's guards are parts that are present, which start their enter transition for a frame when they bind",
    },
  ],
  composite: [
    {
      match: /^hamur-composite-item: the upgrade wrote tabindex again$/,
      states: () => true,
      reason: ROVING_STOP,
    },
  ],
}

const POPUP_LABEL_REFS =
  'In place (decision 91) the Popup is in the server HTML ahead of its Title and Description: React, Vue and Solid write `aria-labelledby` and `aria-describedby` with an id no element of the server HTML carries, and Svelte and Angular leave them out until the Title and Description register on the client; hydrating logs no mismatch in either'

const IN_PLACE_STYLE =
  "The harness's server stand-in, not Angular: in place (decision 91) the Backdrop is in the server HTML, Angular's renderer writes its styles with `style.setProperty`, and jsdom drops the vendor `-webkit-user-select` there"

const inPlace = (state: State) => state.props.inPlace === true

/** Svelte and Angular leave an in-place Popup's label references out of the server HTML. */
function popupLabelRefs(
  attributes: string[] = ['aria-labelledby', 'aria-describedby'],
): KnownDivergence[] {
  return (['svelte', 'angular'] as const).flatMap((framework) =>
    attributes.map((attribute) => ({
      framework,
      attribute,
      states: inPlace,
      reason: POPUP_LABEL_REFS,
    })),
  )
}

/** An in-place dialog: its label references, and Angular's Backdrop style in the stand-in. */
function inPlaceDialog(): KnownDivergence[] {
  return [
    ...popupLabelRefs(),
    { framework: 'angular', attribute: 'style', states: inPlace, reason: IN_PLACE_STYLE },
  ]
}

const GENERATED_CONTROL_ID: KnownDivergence = {
  framework: 'web',
  attribute: 'id',
  reason:
    "a web control takes its generated id (the Field's control id) when it binds; the server template has none, so an author who points a `<label for>` at it writes the id",
}

const NO_HIDDEN_INPUT: KnownDivergence = {
  framework: 'web',
  element: 'input',
  attribute: 'aria-hidden',
  reason:
    'a web control has no hidden input: its root is a form-associated element whose value reaches the form through `ElementInternals`',
}

export const knownDivergences: Record<string, KnownDivergence[]> = {
  repeater: [
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'the Instructions take their generated id when they bind; the server template has none, so an author who points at them writes the id',
    },
    {
      framework: 'web',
      attribute: 'aria-describedby',
      reason:
        "`renderAttributes` evaluates one part: a Handle's reference to the generated id of the Instructions is written by the element when it upgrades (the README's server references)",
    },
  ],
  'section-nav': [
    {
      framework: 'angular',
      attribute: 'style',
      states: (state) => state.props.prehydrate === true,
      reason:
        "The harness's server stand-in, not Angular: it runs the pre-hydration script Angular inserts in its document, which writes the variables as zeros there",
    },
    {
      framework: 'vue',
      attribute: 'data-allow-mismatch',
      states: (state) => state.props.prehydrate === true,
      reason:
        "Vue's own hydration hint, which no other renderer has an attribute for: the pre-hydration script positions the Indicator, which Vue would report as a style mismatch",
    },
  ],
  stepper: [
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'an Item, a Trigger, a Title, a Description and a Panel take their generated ids when they bind; the server template has none, so an author who points at one writes its id',
    },
  ],
  switch: [
    GENERATED_CONTROL_ID,
    {
      framework: 'web',
      attribute: 'disabled',
      states: (state) => state.props.nativeButton === true && state.props.disabled === true,
      reason:
        "`disabled` is the web template's option attribute, which the comparison leaves out as the author's; with `nativeButton` the root's slot writes the same attribute",
    },
    NO_HIDDEN_INPUT,
  ],
  input: [GENERATED_CONTROL_ID],
  'otp-field': [GENERATED_CONTROL_ID, NO_HIDDEN_INPUT],
  collapsible: [
    {
      framework: 'web',
      attribute: 'aria-controls',
      reason:
        "`renderAttributes` evaluates one part: the Trigger's reference to the Panel's generated id is written by the element when it upgrades (the README's server references)",
    },
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'the Panel takes its generated id when it binds; the server template has none, so an author who points `aria-controls` at it writes the id',
    },
    {
      framework: 'web',
      extra: 'div',
      attribute: 'hidden',
      states: (state) =>
        !state.props.open &&
        !state.props.defaultOpen &&
        !state.props.keepMounted &&
        !state.props.hiddenUntilFound,
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no closed Panel",
    },
  ],
  popover: popupLabelRefs(),
  citation: popupLabelRefs(['aria-labelledby']),
  dialog: inPlaceDialog(),
  'alert-dialog': inPlaceDialog(),
  drawer: inPlaceDialog(),
  spotlight: inPlaceDialog(),
  lightbox: [
    ...(['svelte', 'angular'] as const).flatMap((framework) => [
      {
        framework,
        attribute: 'aria-controls' as const,
        states: inPlace,
        reason:
          'In place (decision 91) Previous and Next are in the server HTML ahead of the Viewport they control: React, Vue and Solid write `aria-controls` with the Viewport id, which the Viewport carries in the same HTML, and Svelte and Angular leave it out until the Viewport registers on the client; hydrating logs no mismatch in either',
      },
    ]),
    { framework: 'angular', attribute: 'style', states: inPlace, reason: IN_PLACE_STYLE },
    {
      framework: 'web',
      attribute: 'aria-controls',
      reason:
        "the Viewport's id is generated, and Previous and Next name it by `aria-controls`: the elements write both when they upgrade (the README's server references)",
    },
  ],
  'zoomable-view': (['id', 'aria-controls', 'aria-describedby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the ids of the Viewport and the instructions are generated, and the buttons and the Viewport name them: the elements write both when they upgrade (the README's server references)",
  })),
  'file-upload': [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      states: (state) => state.props.clear === true,
      reason:
        'The Clear is named by its text: where the server cannot read the children it renders, it writes the default name (`labels.clear`), which the primitive drops once the element is bound and its text is read',
    },
  ],
  scheduler: [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      reason:
        'A navigation button is named by its text: where the server cannot read the children it renders, it writes the default name (`labels.today`, or the range the button goes to), which the primitive drops once the element is bound and its text is read',
    },
  ],
  'csp-provider': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The Tabs reader: Angular's Indicator writes its `--active-tab-*` variables on the server (effects run there); the others write them in the client",
    },
  ],
  'rolling-number': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom drops the vendor `-webkit-user-select` there, where the other frameworks keep the string the primitive gives",
    },
  ],
  'number-field': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom drops the vendor `-webkit-user-select` there; Angular's platform-server keeps it on the scrub area and the steppers",
    },
  ],
  tabs: [
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'a tab and a panel take their generated ids when they bind; the server template has none, so an author who points at one writes its id',
    },
    {
      framework: 'web',
      extra: 'div',
      attribute: 'hidden',
      states: (state) => !state.props.keepMounted,
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no inactive panel",
    },
    {
      framework: 'web',
      extra: 'span',
      attribute: 'hidden',
      states: (state) => state.props.value === null,
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no Indicator with no tab selected",
    },
  ],
  'list-detail': [
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'the Title takes its generated id when it binds; the server template has none, so an author who points at one writes its id',
    },
  ],
  'loading-overlay': [
    {
      framework: 'web',
      extra: 'div',
      attribute: 'hidden',
      states: (state) => !state.props.keepMounted && !state.props.loading,
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no Overlay",
    },
  ],
  'message-thread': (['id', 'aria-labelledby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "`renderAttributes` evaluates one part: the ids of an Author and a Time and their Message's references to them are written by the elements when they upgrade (the README's server references)",
  })),
  accordion: [
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'a trigger and a panel take their generated ids when they bind; the server template has none, so an author who points at one writes its id',
    },
    {
      framework: 'web',
      attribute: 'aria-controls',
      reason:
        "`renderAttributes` evaluates one part: the Trigger's reference to the Panel's generated id is written by the element when it upgrades (the README's server references)",
    },
    {
      framework: 'web',
      attribute: 'aria-labelledby',
      reason:
        "`renderAttributes` evaluates one part: the Panel's reference to the Trigger's generated id is written by the element when it upgrades (the README's server references)",
    },
    {
      framework: 'web',
      extra: 'div',
      attribute: 'hidden',
      states: (state) => !state.props.keepMounted && !state.props.hiddenUntilFound,
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no closed Panel",
    },
  ],
  'scroll-area': [
    {
      framework: 'web',
      attribute: 'id',
      reason:
        "the template's author gives the root an id, which names the viewport's and the scrollbars' `data-id`; the five generate it",
    },
    {
      framework: 'web',
      extra: 'div',
      attribute: 'hidden',
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no unmeasured scrollbar and no corner",
    },
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom drops the vendor `-webkit-user-select` there; Angular's platform-server keeps it on the scrollbars",
    },
  ],
  carousel: [
    {
      framework: 'angular',
      attribute: 'style',
      states: (state) => state.props.snapType === 'proximity',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and the jsdom stand-in leaves `proximity` out of `scroll-snap-type: x proximity`, where the other frameworks keep the string the primitive gives",
    },
  ],
  'wheel-picker': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom's CSSOM writes `overflow-x` with `overflow-y` as one `overflow`, where the other frameworks keep the strings the primitive gives",
    },
  ],
  stories: [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom's CSSOM leaves out `-webkit-touch-callout`, where the other frameworks keep the string the primitive gives",
    },
  ],
  marquee: [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom's CSSOM writes `overflow-x` with `overflow-y` as `overflow: clip visible` and `flex: none` as `flex: 0 0 auto`, where the other frameworks keep the strings the primitive gives",
    },
  ],
  clipboard: [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      states: (state) => state.props.text === true,
      reason:
        "A Svelte Trigger's children are a snippet it renders after its opening tag, so the server cannot know its text: it writes the default name (`labels.copy`) and the primitive drops it once the element is bound",
    },
    {
      framework: 'web',
      attribute: 'id',
      reason:
        'the Label, the Input and the Trigger take their generated ids when they bind, with the references between them (`for`, `aria-labelledby`) that the five write on the client too; the server template has none',
    },
  ],
  'media-player': [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      reason:
        'A button is named by its text: where the server cannot read the children it renders, the SeekButton with text writes the default name (`labels.seekForward` with the amount), which the primitive drops once the element is bound and its text is read',
    },
  ],
  'voice-recorder': [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      reason:
        'A button is named by its text: where the server cannot read the children it renders, the Cancel with text writes the default name (`labels.cancel`), which the primitive drops once the element is bound and its text is read',
    },
    {
      framework: 'web',
      attribute: 'id',
      reason: "the root's id is generated when it upgrades; the server template has none",
    },
    ...['audio', 'div'].map((extra) => ({
      framework: 'web' as const,
      extra,
      attribute: 'hidden',
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no Audio without a recording and no Error without an error",
    })),
  ],
  'camera-capture': [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      reason:
        "As Clipboard's Trigger: a Trigger's children are a snippet the server cannot read, so it writes its default name (`labels.start`) and the primitive drops it once the element is bound and reads its text",
    },
  ],
  timer: [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      reason:
        "As Clipboard's Trigger: a Trigger's children are a snippet the server cannot read, so the Reset Trigger writes its generated name (`labels.reset`) and the primitive drops it once the element is bound and reads its text",
    },
  ],
  'qr-code': [
    {
      framework: 'svelte',
      attribute: 'aria-label',
      states: (state) => state.props.download === true,
      reason:
        "As Clipboard's Trigger: the DownloadTrigger's text is a snippet the server cannot read, so it writes `labels.download` and the primitive drops it once the element is bound",
    },
  ],
  splitter: [
    {
      framework: 'svelte',
      attribute: 'style',
      states: (state) => state.props.pending === true,
      reason:
        "A Svelte Root cannot see the Panels after the one it renders, so a Panel without a size gets what the Panels before it leave of 100, shared among those without one so far (70 for the editor Panel); React's Root reads every Panel among its children and shares it with the px Panel after it (35). After mount the layout resolves the sizes in both",
    },
    ...['aria-valuenow', 'aria-valuetext', 'data-at-max'].map((attribute): KnownDivergence => ({
      framework: 'svelte',
      attribute,
      states: (state) => state.props.pending === true,
      reason:
        "The Separator before the px Panel reports the editor Panel it follows at the size that Panel renders, which is Svelte's share above (70, at the most it can take beside the Panel after it, which the Separator takes as one without limits)",
    })),
  ],
  'image-cropper': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom's CSSOM drops the vendor `-webkit-user-select` the Image's style carries, where the other frameworks keep the string the primitive gives",
    },
  ],
  'signature-pad': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom's CSSOM drops the vendor `-webkit-user-select` and `-webkit-touch-callout` and writes `top`, `right`, `bottom` and `left` as `inset: 0`, where the other frameworks keep the strings the primitive gives",
    },
  ],
  'availability-grid': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom's CSSOM drops the vendor `-webkit-user-select` and `-webkit-touch-callout` and writes `top`, `right`, `bottom` and `left` as `inset: 0`, where the other frameworks keep the strings the primitive gives",
    },
    GENERATED_CONTROL_ID,
    NO_HIDDEN_INPUT,
  ],
  'meter-group': [
    {
      framework: 'angular',
      attribute: 'style',
      reason:
        "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom rounds a percentage to four decimals there (`57.1429%`)",
    },
  ],
  'segment-group': [
    {
      framework: 'vue',
      attribute: 'data-allow-mismatch',
      states: (state) => state.props.prehydrate === true,
      reason:
        "Vue's own hydration hint, which no other renderer has an attribute for: the pre-hydration script positions the Indicator, which Vue would report as a style mismatch",
    },
    GENERATED_CONTROL_ID,
    NO_HIDDEN_INPUT,
    {
      framework: 'web',
      extra: 'span',
      attribute: 'hidden',
      states: (state) =>
        state.props.value === null ||
        (state.props.value === undefined && state.props.defaultValue === undefined),
      reason:
        "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no Indicator with no Item checked",
    },
  ],
  'overflow-list': [
    {
      framework: 'vue',
      attribute: 'data-allow-mismatch',
      states: (state) => state.props.renderBeforeHydration === true,
      reason:
        "Vue's own hydration hint, which no other renderer has an attribute for: the prehydration script changes `hidden` and the hidden count, which Vue would report as an attribute mismatch; it goes once the Root has mounted",
    },
  ],
  slider: [
    {
      framework: 'vue',
      attribute: 'data-allow-mismatch',
      states: (state) => state.props.thumbAlignment === 'edge',
      reason:
        "Vue's own hydration hint, which no other renderer has an attribute for: the pre-hydration script moves the thumbs and the indicator, which Vue would report as a style mismatch; it goes once the root mounts",
    },
    {
      framework: 'web',
      attribute: 'id',
      reason:
        "the web server template renders each part on its own (`renderAttributes`), with no Field id to derive the root's, the label's, the thumbs' and the inputs' ids from: each part writes its id when it upgrades",
    },
    {
      framework: 'web',
      attribute: 'aria-labelledby',
      reason:
        'the web server template renders each part on its own (`renderAttributes`), with no id for the Label: the inputs name it when they upgrade',
    },
  ],
}

// The positioned popups on Popover's Popup (and Tour's) name their Title and Description in place
// as Popover's does (BN-549).
for (const id of [
  'popconfirm',
  'tour',
  'cascader',
  'tree-select',
  'color-picker',
  'date-picker',
  'date-range-picker',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'week-picker',
  'time-picker',
  'time-range-picker',
]) {
  knownDivergences[id] = [...(knownDivergences[id] ?? []), ...popupLabelRefs()]
}

// The web popups (BN-555): the server template is the author's markup, the parts' ids are the
// elements', and the position is the browser's.
const WEB_POPUP_REFS =
  "`renderAttributes` evaluates one part: a popup's generated ids (its Trigger's, Popup's, Title's and Description's) and the references to them are written by the elements when they upgrade (the README's server references)"
const WEB_PORTAL =
  "the five render a Portal's subtree on the client only; the web template is the author's portal element with its parts, which moves to its container when it upgrades (`hidden` while the popup is closed)"
const LABELLED = ['popover', 'popconfirm']
for (const id of ['popover', 'popconfirm', 'tooltip', 'preview-card', 'truncated-text']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(id === 'truncated-text'
      ? []
      : ['id', ...(LABELLED.includes(id) ? ['aria-labelledby', 'aria-describedby'] : [])]
    ).map(
      (attribute) => ({ framework: 'web' as const, attribute, reason: WEB_POPUP_REFS }),
    ),
    ...['data-base-ui-portal', 'hidden'].map((attribute) => ({
      framework: 'web' as const,
      extra: 'div',
      attribute,
      states: (state: State) => !inPlace(state),
      reason: WEB_PORTAL,
    })),
  ]
  expectedLogs[id] = [
    {
      match: /-positioner: the upgrade wrote style again$/,
      states: () => true,
      reason:
        "the Positioner's `style` is the runtime's floating style, which it writes in the browser when the Positioner binds, open or closed",
    },
    {
      match:
        /: the upgrade wrote (?:style|data-side|data-uncentered|aria-expanded|data-base-ui-inert) again$/,
      states: (state) => state.props.defaultOpen === true,
      reason:
        "an open popup is positioned in the browser (the Positioner's and Arrow's `style`, `data-uncentered`, a flipped `data-side`) and its Trigger takes the open state (`aria-expanded`, a modal's outside elements `data-base-ui-inert`) when it binds, which the five write on the client after hydrating too",
    },
  ]
}

expectedLogs['truncated-text'].push({
  match: /-(?:portal|positioner): the upgrade wrote hidden again$/,
  states: () => true,
  reason:
    'a server cannot tell whether the text is cut, so the tooltip is closed there and its Portal and Positioner are written `hidden` again when they upgrade',
})

const announced = (state: State) => state.props.announce === true
expectedLogs.popover.push(
  {
    match: /^Base UI: A Popover with `announce` opened with a focusable element inside its popup\./,
    states: (state) => announced(state) && state.props.defaultOpen === true,
    reason: "the tree's Popup holds a Close, and an announced one is only for text",
  },
  {
    match: /^Base UI: <Popover\.Root> has both `announce` and `modal`\./,
    states: (state) => announced(state) && state.props.modal !== false,
    reason: 'the states cross `announce` with every `modal`, and the two props exclude each other',
  },
)

// The color lane of BN-705: the form controls have no hidden input, and the picker's popup is
// Popover's.
for (const id of ['rating', 'color-swatch', 'color-swatch-picker', 'color-picker', 'emoji-picker'])
  knownDivergences[id] = [...(knownDivergences[id] ?? []), NO_HIDDEN_INPUT]
knownDivergences['angle-slider'] = [
  ...(knownDivergences['angle-slider'] ?? []),
  ...(['id', 'for', 'aria-labelledby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the web server template renders each part on its own (`renderAttributes`), with no Field id to derive the root's, the Label's and the input's ids from, nor the Value's `for` that names the input and the input's `aria-labelledby` that names the Label: each part writes them when it upgrades",
  })),
]
expectedLogs['camera-capture'] = [
  {
    match: /^(?:hamur-camera-capture|button): the upgrade wrote (?:data-status|hidden) again$/,
    states: (state) => state.props.autoStart === true && state.props.disabled !== true,
    reason:
      '`autoStart` asks for the camera when the Root binds, so the status leaves `idle` and the triggers follow, as in the five in their effects after hydrating',
  },
]
expectedLogs['angle-slider'] = [
  {
    match:
      /^(?:hamur-angle-slider-label: the upgrade wrote id|hamur-angle-slider: the upgrade wrote aria-labelledby) again$/,
    states: () => true,
    reason:
      'the Label takes the id its root generates and the root registers its label with the Field link when they bind, which the five do in their effects after hydrating',
  },
]
knownDivergences['image-compare'] = [
  ...(['id', 'aria-controls'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the web server template renders each part on its own (`renderAttributes`), with no ids for the layers nor the input's `aria-controls` that names them: the layers and the input write them when they upgrade",
  })),
  {
    framework: 'web' as const,
    attribute: 'aria-label',
    reason:
      "the author's `aria-label` stays on `<hamur-image-compare-handle>`, which names its own input with it, as a Slider thumb does",
  },
]
expectedLogs['image-compare'] = [
  {
    match: /^input: the upgrade wrote (aria-label|aria-valuetext) again$/,
    states: () => true,
    reason:
      'the Handle names its input with its own `aria-label` when it binds, and the value text is spelled in the runtime locale once hydrated (en-US on the server), as the five do in their effects after hydrating',
  },
]
knownDivergences['animated-image'] = (['id', 'aria-describedby'] as const).map((attribute) => ({
  framework: 'web' as const,
  attribute,
  reason:
    "the web server template renders each part on its own (`renderAttributes`), with no id for the Image nor the PlayControl's `aria-describedby` that names it: both write them when they upgrade",
}))
expectedLogs['animated-image'] = [
  {
    match: /^img: the upgrade wrote data-loading again$/,
    states: () => true,
    reason:
      'the Image reads its loading status from the `img` when it binds (`data-loading` until it loads), as the five do in their effects after hydrating',
  },
  {
    match: /^(?:canvas: the upgrade wrote (?:data-slot|aria-hidden|style)|img: the upgrade wrote style) again$/,
    states: (state) => state.props.stillSrc === undefined,
    reason:
      'the server writes no canvas; the Still adds one when it upgrades and hides the stopped image under it, which the five do in their effects after hydrating',
  },
]
expectedLogs['color-swatch-picker'] = [
  { match: /-item: the upgrade wrote tabindex again$/, states: () => true, reason: ROVING_STOP },
]
knownDivergences['color-picker'] = [
  ...(knownDivergences['color-picker'] ?? []),
  ...(['id', 'aria-labelledby', 'aria-describedby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason: WEB_POPUP_REFS,
  })),
  {
    framework: 'web' as const,
    extra: 'div',
    attribute: 'hidden',
    states: (state: State) => state.props.trigger === true && !inPlace(state),
    reason: WEB_PORTAL,
  },
]
expectedLogs['color-picker'] = [
  {
    match: /^button: the upgrade wrote (?:aria-disabled|data-unsupported) again$/,
    states: () => true,
    reason:
      'the EyeDropper reads whether the browser has the EyeDropper API when it binds: the server cannot know, so it renders it unsupported, as the five do before their effects run',
  },
]

// The web dialogs, drawer and toast (BN-555): as the popups', the template is the author's markup, the
// ids the parts name each other by are the elements', and what the runtime measures or marks is
// written in the browser.
const WEB_DIALOG_OPEN =
  'an open dialog marks everything outside it (`data-base-ui-inert`, `aria-hidden`) and its Trigger takes the open state (`aria-expanded`) when its parts bind, which the five write on the client after hydrating too'
const WEB_DIALOG_BACKDROP =
  'an in-place Backdrop starts its transition when it binds (decision 91), which the five do in their effects after hydrating'
for (const id of ['dialog', 'alert-dialog', 'drawer', 'spotlight', 'lightbox']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(id === 'lightbox'
      ? (['id'] as const)
      : (['id', 'aria-labelledby', 'aria-describedby'] as const)
    ).map((attribute) => ({
      framework: 'web' as const,
      attribute,
      reason: WEB_POPUP_REFS,
    })),
    ...(['data-base-ui-portal', 'hidden'] as const).map((attribute) => ({
      framework: 'web' as const,
      extra: 'div',
      attribute,
      states: (state: State) => !inPlace(state),
      reason: WEB_PORTAL,
    })),
  ]
  expectedLogs[id] = [
    {
      match:
        /: the upgrade wrote (?:aria-expanded|data-base-ui-inert|aria-hidden|data-inactive|style) again$/,
      states: (state) => state.props.defaultOpen === true,
      reason: WEB_DIALOG_OPEN,
    },
    {
      match: /-backdrop: the upgrade wrote data-starting-style again$/,
      states: () => true,
      reason: WEB_DIALOG_BACKDROP,
    },
    ...(id === 'drawer'
      ? [
          {
            match: /^hamur-drawer-popup: the upgrade wrote style again$/,
            states: () => true,
            reason:
              "the Popup's swipe variables and snap point offset are measured when it binds, which the five do in their effects after hydrating",
          },
        ]
      : []),
  ]
}
knownDivergences.spotlight = [...knownDivergences.spotlight, NO_HIDDEN_INPUT]
expectedLogs.lightbox.push(
  {
    match: /^button: the upgrade released the first trigger$/,
    states: ({ props }) => props.defaultOpen === true && props.value === 1,
    reason:
      'the first trigger owns an initially open dialog until the trigger for the selected second slide binds',
  },
  {
    match: /^hamur-lightbox-(?:backdrop|popup): the upgrade wrote hidden again$/,
    states: (state) => state.props.defaultOpen !== true,
    reason:
      "a closed in-place Backdrop and Popup keep their elements, `hidden` (the README's known differences), which the upgrade writes as it binds",
  },
  {
    match:
      /^(?:button|hamur-lightbox-(?:popup|slide|thumbnails)): the upgrade wrote aria-label again$/,
    states: () => true,
    reason:
      "a web part's `aria-label` is the author's attribute, so the server template leaves the default name out and the part writes it when it binds",
  },
  {
    match: /^(?:img|hamur-lightbox-viewport): the upgrade wrote style again$/,
    states: () => true,
    reason:
      "the Image's fit, pan and zoom variables and the Viewport's swipe variables are measured when they bind, which the five do in their effects after hydrating",
  },
  {
    match: /^(?:img|hamur-lightbox-slide): the upgrade wrote data-status again$/,
    states: () => true,
    reason:
      'the Image reads its loading status from the `img` when it binds, which the five do in their effects after hydrating',
  },
)
knownDivergences['calendar-heatmap'] = [
  {
    framework: 'web',
    attribute: 'id',
    reason:
      "a LegendItem's id is generated, and the Cells name their level's item by it (`aria-describedby`) on the client: the elements write it when they upgrade; the server template has none",
  },
]
expectedLogs['calendar-heatmap'] = [
  {
    match: /^hamur-calendar-heatmap-status: the upgrade wrote data-starting-style again$/,
    states: (state) => state.props.selectionMode === 'range',
    reason:
      "a range heatmap's status region starts its transition when it binds, which the five do in their effects after hydrating",
  },
]
expectedLogs.spotlight.push({
  match: /^input: the upgrade wrote id again$/,
  states: () => true,
  reason:
    "the input takes its generated id (the control id of the command's root) when it binds; the server template has none, as a Combobox's input",
})
// The web menus, menubar and navigation menu (BN-557, batch 40): as the popups', the template is
// the author's markup, whose portal subtree the five render on the client only; a closed popup in
// place and an unchecked item's indicator are elements the web parts keep, `hidden`.
const WEB_ABSENT_PART =
  "an absent web part keeps its element, `hidden` (the README's known differences), where the five render nothing: a closed popup in place, an unchecked item's Indicator"
const WEB_MENU_MEASURED =
  "the popup layer positions and starts the transition of an open or kept popup in the browser (`style`, `data-align`, `data-side`, `data-uncentered`, `data-instant`, `data-starting-style`), as the five do in their effects after hydrating"
const WEB_MENU_ITEMS =
  "an item takes its checked state from the author's default (`default-checked`, `default-value`) and its disabled state from its group or menubar when it binds, and a part that was absent writes its attributes when it shows; the server template evaluates one part"
const WEB_MENU_OPEN =
  'an open menu marks its trigger (`aria-expanded`, `data-popup-open`) and the elements outside a modal one (`data-base-ui-inert`) when its parts bind, which the five write on the client after hydrating too'
for (const id of ['menu', 'context-menu', 'menubar', 'navigation-menu']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(['id', 'aria-controls'] as const)
      .filter((attribute) => attribute === 'id' || id === 'navigation-menu')
      .map((attribute) => ({ framework: 'web' as const, attribute, reason: WEB_POPUP_REFS })),
    {
      framework: 'web' as const,
      extra: 'div',
      attribute: 'data-base-ui-portal',
      reason: WEB_PORTAL,
    },
    ...(id === 'navigation-menu'
      ? [
          {
            framework: 'web' as const,
            extra: 'div',
            attribute: 'data-unmounted',
            states: (state: State) => !state.props.keepMounted,
            reason:
              'a web content stays in its item, closed, until the item opens (it moves into the viewport then), where the five render none while it is not mounted',
          },
        ]
      : [
          {
            framework: 'web' as const,
            extra: 'span',
            attribute: 'hidden',
            reason: WEB_ABSENT_PART,
          },
        ]),
    ...(id === 'menubar'
      ? [
          ...(['aria-disabled', 'data-disabled'] as const).map((attribute) => ({
            framework: 'web' as const,
            attribute,
            reason:
              "a disabled menu's items are disabled by the root's option when they bind; the server template evaluates one part",
          })),
          {
            framework: 'web' as const,
            attribute: 'data-rootownerid',
            reason:
              "a menu in a menubar names its own root (the menu element's id) as the owner of its popup, where the five name the menubar",
          },
        ]
      : []),
  ]
  expectedLogs[id] = [
    ...(id === 'navigation-menu'
      ? []
      : [
          {
            match:
              /^hamur-(?:context-)?menu-(?:checkbox|radio)-item-indicator: the upgrade showed the checked indicator$/,
            states: () => true,
            reason: WEB_MENU_ITEMS,
          },
        ]),
    {
      match:
        /: the upgrade wrote (?:style|data-starting-style|data-align|data-side|data-uncentered|data-instant) again$/,
      states: () => true,
      reason: WEB_MENU_MEASURED,
    },
    {
      match:
        /: the upgrade wrote (?:aria-checked|data-unchecked|data-checked|data-slot|aria-hidden|data-disabled|aria-disabled|aria-haspopup|data-rootownerid|data-base-ui-portal) again$/,
      states: () => true,
      reason: WEB_MENU_ITEMS,
    },
    {
      match:
        /: the upgrade wrote (?:aria-expanded|data-popup-open|data-base-ui-inert|tabindex|role) again$/,
      states: () => true,
      reason: WEB_MENU_OPEN,
    },
  ]
}
knownDivergences.toast = [
  ...(knownDivergences.toast ?? []),
  {
    framework: 'web',
    attribute: 'id',
    reason:
      "a toast's Title and Description take their generated ids when they bind; the server template has none",
  },
  {
    framework: 'web',
    extra: 'div',
    attribute: 'data-base-ui-portal',
    states: (state) => !inPlace(state),
    reason: WEB_PORTAL,
  },
]
expectedLogs.toast = [
  {
    match: /^hamur-toast-toast: the upgrade wrote style again$/,
    states: () => true,
    reason:
      "a toast's `--toast-height`, `--toast-index` and `--toast-offset-y` are measured when its parts bind, which the five do in their effects after hydrating",
  },
]

// The web lists (BN-557): the template is the author's markup, so an open popup's portal is in it.
const WEB_LIST_LOGS: ExpectedLog[] = [
  {
    match: /^button: the upgrade wrote id again$/,
    states: () => true,
    reason:
      "a web control takes its generated id (the Field's control id) when it binds; the server template has none",
  },
  {
    match: /-(?:positioner|popup|list|arrow): the upgrade wrote (?:style|data-side) again$/,
    states: () => true,
    reason:
      "the runtime positions the popup in the browser (the Positioner's, Popup's, List's and Arrow's `style`, a flipped `data-side`) when the parts bind, which the five write on the client after hydrating too",
  },
  {
    match:
      /-(?:popup|list): the upgrade wrote (?:role|id|aria-readonly|aria-multiselectable) again$/,
    states: () => true,
    reason:
      "the server cannot know the Popup holds a List: the listbox role, its id and its `aria-*` move from the Popup to the List when it binds, as the five's effect does",
  },
  {
    match: /-(?:arrow|item-indicator): the upgrade wrote (?:hidden|data-starting-style) again$/,
    states: () => true,
    reason:
      'an Arrow and an ItemIndicator start their transition when they bind (decision 91), which the five do in their effects after hydrating',
  },
  {
    match: /^button: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'a visible Clear starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
  {
    match: /-item: the upgrade wrote tabindex again$/,
    states: () => true,
    reason: ROVING_STOP,
  },
  {
    match: /^div: the upgrade wrote data-base-ui-inert again$/,
    states: (state) => state.props.defaultOpen === true,
    reason: WEB_DIALOG_OPEN,
  },
  {
    match: /^(?:input|hamur-(?:combobox|autocomplete)-item): the upgrade wrote id again$/,
    states: () => true,
    reason:
      "an input and the items take their generated ids (the Field's control id, `<id>-<index>`) when they bind; the server template has none",
  },
  {
    match:
      /^(?:button: the upgrade wrote (?:tabindex|aria-haspopup)|input: the upgrade wrote value) again$/,
    states: () => true,
    reason:
      "the input is inside the popup until the parts mount (`inputInsidePopup`), and the runtime writes the input's text when they bind: the trigger's `tabindex` and `aria-haspopup` and the input's `value` follow, as the five's effects do after hydrating",
  },
]
expectedLogs.listbox = [
  {
    match: /^hamur-listbox: the upgrade wrote data-empty again$/,
    states: () => true,
    reason:
      "the root's `data-empty` follows the items it holds, which register when they bind; the server template has none, as the five's items register in effects",
  },
  {
    match: /-item-indicator: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'an ItemIndicator starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
  { match: /-item: the upgrade wrote tabindex again$/, states: () => true, reason: ROVING_STOP },
]
knownDivergences.listbox = [
  ...(knownDivergences.listbox ?? []),
  GENERATED_CONTROL_ID,
  NO_HIDDEN_INPUT,
]
for (const id of ['select', 'combobox', 'autocomplete']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    { framework: 'web' as const, attribute: 'id', reason: WEB_POPUP_REFS },
    NO_HIDDEN_INPUT,
    {
      framework: 'web' as const,
      extra: 'div',
      attribute: 'data-base-ui-portal',
      states: (state: State) => !inPlace(state),
      reason: WEB_PORTAL,
    },
  ]
  expectedLogs[id] = [...WEB_LIST_LOGS]
}

// The web layout components (BN-704): the template is the author's markup, the ids the parts name
// each other by are the elements', and what the runtime measures is written in the browser.
const WEB_LAYOUT_MEASURED = (what: string) =>
  `${what} when the parts bind, which the five write in their effects after hydrating too`
knownDivergences.carousel = [
  ...(knownDivergences.carousel ?? []),
  ...(['id', 'aria-controls'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the Viewport's id is generated, and the Previous, Next and AutoplayControl name it by `aria-controls`: the elements write both when they upgrade, and a Slide's id is its element's generated key (the README's server references)",
  })),
  {
    framework: 'web',
    extra: 'button',
    attribute: 'hidden',
    states: (state) => !state.props.autoplay,
    reason:
      "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no AutoplayControl without autoplay",
  },
]
knownDivergences.stories = [
  ...(knownDivergences.stories ?? []),
  ...(['id', 'aria-controls'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the Viewport's id is generated, and the AutoplayControl, Previous and Next name it by `aria-controls`: the elements write both when they upgrade (the README's server references)",
  })),
]
expectedLogs.carousel = [
  {
    match:
      /^hamur-carousel-slide: the upgrade wrote (?:id|aria-label|aria-roledescription|role) again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED(
      "a Slide's id is its element's generated key, and its role and name follow the pages the runtime measures",
    ),
  },
  {
    match:
      /^(?:button: the upgrade wrote (?:aria-disabled|data-disabled|aria-selected|tabindex)|hamur-carousel(?:-viewport)?: the upgrade wrote (?:data-at-(?:start|end)|aria-live)|hamur-carousel-slide: the upgrade wrote data-active) again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED(
      "the pages are measured, so the ends, the active Slide, the selected Tab's tab stop and the autoplay's live region follow",
    ),
  },
]
expectedLogs.splitter = [
  {
    match:
      /^(?:hamur-splitter-panel: the upgrade wrote (?:style|inert)|hamur-splitter-separator: the upgrade wrote (?:aria-value(?:now|min|max|text)|data-at-(?:min|max))) again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED(
      "the Root lays the Panels out from their measured box: each Panel's flex, a collapsed Panel's `inert` and a Separator's values follow the measured sizes",
    ),
  },
]
expectedLogs.marquee = [
  ...(expectedLogs.marquee ?? []),
  {
    match: /^hamur-marquee-(?:viewport|content): the upgrade wrote (?:style|data-index) again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED(
      'the Viewport and the Content are measured (`--marquee-duration`, `--marquee-gap`) and the copies are drawn and indexed',
    ),
  },
]
knownDivergences['media-player'] = [
  ...(knownDivergences['media-player'] ?? []),
  {
    framework: 'web',
    attribute: 'id',
    reason:
      "the Seek's and the Volume's ids derive from a Field's, which the elements generate when they upgrade; the server template has none",
  },
  {
    framework: 'web',
    extra: 'div',
    attribute: 'hidden',
    reason:
      "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no Error without an error",
  },
]
expectedLogs['media-player'] = [
  {
    match:
      /^(?:hamur-media-player(?:-(?:seek|volume)-thumb)?: the upgrade wrote (?:id|data-loading)|hamur-media-player-time: the upgrade wrote datetime|input: the upgrade wrote aria-valuetext) again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED(
      'the player reads its media element (no source: loading, at 0), and the thumbs take the ids their Slider generates',
    ),
  },
]
for (const id of ['floating-panel', 'tour']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(id === 'tour' ? ['id', 'aria-labelledby', 'aria-describedby'] : ['id']).map(
      (attribute) => ({ framework: 'web' as const, attribute, reason: WEB_POPUP_REFS }),
    ),
    ...(['data-base-ui-portal', 'hidden'] as const).map((attribute) => ({
      framework: 'web' as const,
      extra: 'div',
      attribute,
      states: (state: State) =>
        !inPlace(state) &&
        (id !== 'tour' || (attribute === 'data-base-ui-portal') === Boolean(state.props.keepMounted)),
      reason: WEB_PORTAL,
    })),
  ]
}
expectedLogs['floating-panel'] = [
  {
    match:
      /^(?:hamur-floating-panel-popup: the upgrade wrote style|button: the upgrade wrote aria-expanded) again$/,
    states: (state) => state.props.defaultOpen === true,
    reason: WEB_LAYOUT_MEASURED(
      'an open panel is placed in the viewport (its `style`, clamped to the measured box) and its Trigger takes the open state (`aria-expanded`)',
    ),
  },
]
expectedLogs.tour = [
  {
    match: /^hamur-tour-positioner: the upgrade showed the tour part$/,
    states: ({ props }) => props.defaultOpen === true,
    reason: 'the positioner opens when the browser resolves the initial step',
  },
  {
    match: /^hamur-tour-(?:spotlight|portal): the upgrade showed the tour part$/,
    states: ({ props }) => props.defaultOpen === true && props.inPlace === false,
    reason: 'the portal and spotlight open after the browser locates the target',
  },
  {
    match:
      /^(?:hamur-tour-(?:positioner|backdrop|spotlight|arrow|popup)|div): the upgrade wrote (?:style|data-side|data-uncentered|data-starting-style|data-base-ui-inert) again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED(
      "an open tour resolves its step's target and is positioned in the browser (the Positioner's, Arrow's, Backdrop's and Spotlight's `style`, a flipped `data-side`), and a modal one marks the page outside it",
    ),
  },
  {
    match: /^hamur-tour-popup: the upgrade wrote aria-label again$/,
    states: () => true,
    reason: WEB_LAYOUT_MEASURED("the Popup's name follows the step shown once its target resolves"),
  },
]

// The inputs of BN-705: a control's id and a Toggle's or Clear's `aria-controls` are generated
// when the parts bind, the formatted controls and Editable have no hidden input, and an absent
// part keeps its element, `hidden`.
const WEB_ABSENT =
  "an absent web part keeps its element, `hidden` (the README's known differences), where the five render nothing"
const WEB_TEXT_REFS =
  "a web input takes its generated id (the Field's control id) when it binds, and the part that names it (`aria-controls`) writes it then; the server template has none, so an author who points a `<label for>` at it writes the id"
for (const id of ['password-input', 'search-field']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(['id', 'aria-controls'] as const).map((attribute) => ({
      framework: 'web' as const,
      attribute,
      reason: WEB_TEXT_REFS,
    })),
  ]
}
knownDivergences['search-field'].push({
  framework: 'web',
  extra: 'button',
  attribute: 'hidden',
  reason: `${WEB_ABSENT}: the Clear of an empty field`,
})
expectedLogs['search-field'] = [
  {
    match: /^button: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'the Clear of a filled field starts its enter transition when it binds, as the five do in their effects after hydrating',
  },
]
knownDivergences['search-highlight'] = [
  ...(knownDivergences['search-highlight'] ?? []),
  { framework: 'web', attribute: 'id', reason: WEB_TEXT_REFS },
]
expectedLogs['search-highlight'] = [
  {
    match: /^button: the upgrade wrote (?:aria|data)-disabled again$/,
    states: (state) => Boolean(state.props.query ?? state.props.defaultQuery),
    reason:
      'the Content is searched once it binds, so Previous and Next lose the disabled state of a search with no matches, as the five do in their effects after hydrating',
  },
]
for (const id of [
  'masked-input',
  'currency-input',
  'payment-card',
  'textarea-autosize',
  'editable',
])
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    GENERATED_CONTROL_ID,
    ...(id === 'textarea-autosize' ? [] : [NO_HIDDEN_INPUT]),
  ]
expectedLogs['currency-input'] = [
  {
    match: /^hamur-currency-input-symbol: the upgrade wrote data-starting-style again$/,
    states: (state) => state.props.currencyPlacement === 'outside',
    reason:
      'the Symbol placed outside starts its enter transition when it binds, as the five do in their effects after hydrating',
  },
]
knownDivergences['prompt-input'] = [
  {
    framework: 'web',
    attribute: 'id',
    reason:
      "the textarea's and the key description's ids are generated: the Input writes them when it upgrades; the server template has none",
  },
  {
    framework: 'web',
    attribute: 'aria-describedby',
    reason:
      'the Input points the textarea at its key description by that generated id when it upgrades',
  },
]
expectedLogs['prompt-input'] = [
  {
    match: /^textarea: the upgrade wrote (style|name|disabled|aria-describedby) again$/,
    states: () => true,
    reason:
      "the Input binds the textarea as a form control: it is sized to its rows, takes its name and disabled state, and is pointed at the key description's generated id, which the five do in their effects after hydrating",
  },
  {
    match: /^button: the upgrade wrote aria-label again$/,
    states: () => true,
    reason:
      'the Submit reads its own text when it binds, and a Submit with text drops the default name it had on the server, as the five do in their effects after hydrating',
  },
  {
    match: /^hamur-prompt-input-key-hint: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'the key description starts its enter transition when it binds, as the five do in their effects after hydrating',
  },
]
knownDivergences['inline-completion'] = [
  {
    framework: 'web',
    attribute: 'id',
    reason:
      "the textarea's and the key description's ids are generated: the Input writes them when it upgrades; the server template has none",
  },
  {
    framework: 'web',
    attribute: 'aria-describedby',
    reason:
      'the Input points the textarea at its key description by that generated id when it upgrades',
  },
  {
    framework: 'angular',
    attribute: 'style',
    reason:
      "The harness's server stand-in, not Angular: Angular's renderer writes styles with `style.setProperty`, and jsdom drops the vendor `-webkit-user-select` there; Angular's platform-server keeps it on the Ghost",
  },
]
expectedLogs['inline-completion'] = [
  {
    match: /^textarea: the upgrade wrote (style|disabled|aria-describedby) again$/,
    states: () => true,
    reason:
      "the Input binds the textarea as a form control: it is sized to its rows, takes its disabled state, and is pointed at the key description's generated id, which the five do in their effects after hydrating",
  },
  {
    match: /^hamur-inline-completion-key-hint: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'the key description starts its enter transition when it binds, as the five do in their effects after hydrating',
  },
]
expectedLogs['textarea-autosize'] = [
  {
    match: /^textarea: the upgrade wrote style again$/,
    states: () => true,
    reason:
      'the textarea is measured and sized to its rows when it binds, which the five do in their effects after hydrating',
  },
]
knownDivergences.editable.push(
  {
    framework: 'web',
    element: 'input',
    attribute: 'name',
    reason:
      'a web Editable has no hidden input for its `name`: the Root is a form-associated element whose value reaches the form through `ElementInternals`',
  },
  ...(['span', 'input', 'button'] as const).map((extra) => ({
    framework: 'web' as const,
    extra,
    attribute: 'hidden',
    reason: `${WEB_ABSENT}: the Preview while editing, the Input while not, and the triggers the state hides`,
  })),
)
expectedLogs.editable = [
  {
    match: /^hamur-editable-preview: the upgrade showed the preview$/,
    states: ({ props }) => props.disabled === true && props.defaultEditing === true,
    reason: 'a disabled Editable ends the initial edit and shows its preview when it syncs',
  },
  {
    match: /^hamur-editable-preview: the upgrade wrote tabindex again$/,
    states: (state) => state.props.triggers === true,
    reason:
      'the Edit trigger registers when it binds and the Preview leaves the tab order then, as the five do in their effects after hydrating',
  },
  {
    match: /^hamur-editable: the upgrade wrote data-editing again$/,
    states: (state) => state.props.disabled === true && state.props.defaultEditing === true,
    reason:
      'a disabled Editable ends the edit its `defaultEditing` started when it syncs, which the five do in their effects after hydrating',
  },
]

// The web inputs of the collections lane (BN-705): the template is the author's markup, the parts'
// ids are the elements', and the Tags register with their Root when they bind.
const WEB_TAG_IDS =
  "a Tag's, its text's and its remove button's ids are generated, and the Tag names its text by them: the elements write them when they upgrade; the server template has none"
const WEB_INPUT_IDS =
  "the parts' ids are generated, and the parts name each other by them (`aria-describedby`): the elements write both when they upgrade; the server template has none"
const NO_HIDDEN_INPUT_TYPE: KnownDivergence = {
  framework: 'web',
  element: 'input',
  attribute: 'type',
  reason:
    'a web control has no hidden inputs (`type="hidden"`): its root is a form-associated element whose value reaches the form through `ElementInternals`',
}
const WEB_TAGS_REGISTER =
  "the Tags register with their Root when they bind, so the Root writes its role, `aria-multiselectable` and `data-empty` again and the grid's roving focus gives a Tag the tab stop, as the five do in their effects after hydrating"
for (const id of ['tag-group', 'tags-input']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    { framework: 'web', attribute: 'id', reason: WEB_TAG_IDS },
  ]
  expectedLogs[id] = [
    ...(expectedLogs[id] ?? []),
    {
      match:
        /^hamur-tags?(?:-input|-group)(?:-list|-tag)?: the upgrade wrote (?:role|aria-multiselectable|data-empty|tabindex) again$/,
      states: () => true,
      reason: WEB_TAGS_REGISTER,
    },
  ]
}
knownDivergences['tags-input'].push(
  { framework: 'web', attribute: 'aria-describedby', reason: WEB_INPUT_IDS },
  NO_HIDDEN_INPUT,
  {
    framework: 'web',
    element: 'input',
    attribute: 'name',
    states: (state) => state.props.name !== undefined,
    reason:
      'a web TagsInput has no name inputs (one `type="hidden"` input per tag): its root is a form-associated element whose tags reach the form through `ElementInternals`',
  },
)
expectedLogs['tags-input'].push(
  {
    match: /^input: the upgrade wrote autocomplete again$/,
    states: () => true,
    reason:
      "the input takes the author's `autocomplete`, else the slot's, when it binds, after its first write",
  },
  {
    match: /^button: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'a visible Clear starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
)
knownDivergences['signature-pad'] = [
  ...(knownDivergences['signature-pad'] ?? []),
  ...(['id', 'aria-describedby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason: WEB_INPUT_IDS,
  })),
  NO_HIDDEN_INPUT,
]
expectedLogs['signature-pad'] = [
  ...(expectedLogs['signature-pad'] ?? []),
  {
    match: /^hamur-signature-pad-state-text: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'the state text starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
  {
    match: /^path: the upgrade wrote d again$/,
    states: () => true,
    reason:
      "the Strokes adopt the server's paths and draw them again from the strokes when they bind, as the five's Strokes do once they mount",
  },
]
knownDivergences['image-cropper'] = [
  ...(knownDivergences['image-cropper'] ?? []),
  NO_HIDDEN_INPUT_TYPE,
]
expectedLogs['image-cropper'] = [
  ...(expectedLogs['image-cropper'] ?? []),
  {
    match: /^(?:hamur-image-cropper|img): the upgrade wrote data-loading again$/,
    states: () => true,
    reason:
      'the image starts loading when it binds (`data-loading` until it loads), as the five do once the Image mounts',
  },
]
knownDivergences['file-upload'] = [
  ...(knownDivergences['file-upload'] ?? []),
  { framework: 'web', attribute: 'id', reason: WEB_INPUT_IDS },
]
expectedLogs['file-upload'] = [
  ...(expectedLogs['file-upload'] ?? []),
  {
    match:
      /^hamur-file-upload-dropzone: the upgrade wrote (?:id|role|tabindex|aria-disabled) again$/,
    states: () => true,
    reason:
      'the Dropzone takes its generated id and reads the Triggers inside it when they bind (a Dropzone with a Trigger is no button), which the five do in their effects after hydrating',
  },
]
for (const id of ['mention-input', 'token-field']) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    { framework: 'web', attribute: 'id', reason: WEB_POPUP_REFS },
    {
      framework: 'web',
      attribute: 'dir',
      reason:
        'the Positioner writes its `dir` from the closest DirectionProvider when it binds; the server template evaluates one part, with no provider',
    },
    id === 'token-field' ? { ...NO_HIDDEN_INPUT, element: 'textarea' } : NO_HIDDEN_INPUT,
  ]
  expectedLogs[id] = [
    ...WEB_LIST_LOGS,
    {
      match: new RegExp(
        `^hamur-${id}-(?:positioner|popup|arrow): the upgrade wrote data-align again$`,
      ),
      states: () => true,
      reason:
        "the popup starts at the trigger character's edge (`align` `start`), which the runtime writes when the Positioner binds, as the five's positioning does after hydrating",
    },
    {
      match:
        /^(?:textarea: the upgrade wrote (?:id|autocomplete)|hamur-token-field-input: the upgrade wrote id) again$/,
      states: () => true,
      reason:
        "the field takes its generated id (the Field's control id) and the author's `autocomplete`, else the slot's, when it binds; the server template has neither",
    },
  ]
}

// The date fields of BN-706: the Root's id, which its segments' and value text's ids and the
// group's name derive from, is generated when it binds, and there is no hidden input.
for (const id of [
  'date-field',
  'time-field',
  'duration-field',
  'date-time-field',
  'month-field',
  'year-field',
])
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    GENERATED_CONTROL_ID,
    {
      framework: 'web',
      attribute: 'aria-labelledby',
      reason:
        "a web segment field's group is named by its own id and its value text's, which the Root generates when it binds; the server template has neither",
    },
    NO_HIDDEN_INPUT,
  ]
for (const id of [
  'calendar',
  'range-calendar',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'week-calendar',
]) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(['id', 'aria-labelledby'] as const).map((attribute) => ({
      framework: 'web' as const,
      attribute,
      reason:
        "the Heading's id is generated, and the grid names itself by it (`aria-labelledby`): the elements write both when they upgrade; the server template has none",
    })),
    NO_HIDDEN_INPUT,
    // A `multiple` calendar's entries are `type="hidden"` inputs.
    ...(['calendar', 'month-calendar', 'year-calendar'].includes(id) ? [NO_HIDDEN_INPUT_TYPE] : []),
  ]
}

// The pickers of BN-706: the server template evaluates each part on its own, so the generated
// ids (the segment field's, its segments' and value text's, the Heading's, the Trigger's and the
// Popup's) and the references to them are written when the elements upgrade; there is no hidden
// input, and the Portal is the author's element.
for (const id of [
  'date-picker',
  'date-range-picker',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'week-picker',
  'time-picker',
  'time-range-picker',
]) {
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(['id', 'aria-labelledby', 'aria-describedby'] as const).map((attribute) => ({
      framework: 'web' as const,
      attribute,
      reason:
        "`renderAttributes` evaluates one part: the generated ids of a picker's parts (the segment field's, its segments' and value text's, the Heading's, the Trigger's and the Popup's) and the references to them are written by the elements when they upgrade",
    })),
    {
      framework: 'web' as const,
      extra: 'div',
      attribute: 'hidden',
      states: (state: State) => !inPlace(state),
      reason: WEB_PORTAL,
    },
    NO_HIDDEN_INPUT,
  ]
  expectedLogs[id] = [
    {
      match: /^hamur-[a-z-]+-(?:positioner|popup): the upgrade wrote (?:style|data-align) again$/,
      states: () => true,
      reason:
        "a picker's popup is aligned to the `start` of its Control or Trigger: the runtime writes the Positioner's floating style and the `data-align` of the Positioner and the Popup when the Positioner binds, as the five's positioning does after hydrating",
    },
    {
      match: /^button: the upgrade wrote aria-disabled again$/,
      states: (state) => state.props.readOnly === true,
      reason:
        "the Trigger's `aria-disabled` is the picker's read-only state, which the picker writes after the Popover's Trigger renders its own attributes when it binds",
    },
  ]
}
for (const id of ['time-picker', 'time-range-picker', 'token-field'])
  expectedLogs[id].push({
    match: /^hamur-[a-z-]+-positioner: the upgrade wrote hidden again$/,
    states: inPlace,
    reason:
      "in place (no Portal) the Positioner takes the server's `hidden` off when it binds and writes it again in the same render, as the closed Positioner carries `hidden`; it ends with the server's attribute",
  })

knownDivergences['phone-input'] = [
  ...(knownDivergences['phone-input'] ?? []),
  NO_HIDDEN_INPUT,
  GENERATED_CONTROL_ID,
]
expectedLogs['phone-input'] = [
  {
    match: /^hamur-phone-input-positioner: the upgrade wrote style again$/,
    states: () => true,
    reason:
      "the Positioner's `style` is the runtime's floating style, which it writes in the browser when the Positioner binds, open or closed",
  },
  {
    match: /^hamur-phone-input-positioner: the upgrade wrote hidden again$/,
    states: inPlace,
    reason:
      "in place (no Portal) the Positioner takes the server's `hidden` off when it binds and writes it again in the same render, as the closed Positioner carries `hidden`; it ends with the server's attribute",
  },
]

// Scheduler on web (BN-706): the server template cannot know the id prefix the Root generates
// when it upgrades, so each Event's id and the handles' names that refer to it are written again.
expectedLogs.scheduler = [
  {
    match: /^hamur-scheduler-event: the upgrade wrote id again$/,
    states: () => true,
    reason:
      "an Event's id is the Root's id prefix and the event's: the web Root generates its prefix when it upgrades, as a server template cannot know it",
  },
  {
    match: /^button: the upgrade wrote aria-labelledby again$/,
    states: () => true,
    reason:
      "a MoveHandle or ResizeHandle is named by its own id and its Event's, which the web Root's generated id prefix writes again when it upgrades",
  },
  {
    match: /^hamur-scheduler-empty: the upgrade wrote data-starting-style again$/,
    states: (state) => state.props.empty === true && state.props.view === 'agenda',
    reason:
      "the Agenda's Empty starts its enter transition when it binds, as the five's presence does after hydrating",
  },
]

// The lists of BN-707: the rows' and cells' ids derive from keys the elements generate when they
// upgrade, so the server template has none, nor the references to them.
const WEB_ROW_IDS =
  "a row's, a cell's and a label's ids derive from the keys the elements generate when they upgrade; the server template has none, so an author who points at one writes its id"
knownDivergences['grid-list'] = [
  ...(knownDivergences['grid-list'] ?? []),
  { framework: 'web', attribute: 'id', reason: WEB_ROW_IDS },
]
expectedLogs['grid-list'] = [
  {
    match: /^hamur-grid-list-item(?:-text|-description)?: the upgrade wrote id again$/,
    states: () => true,
    reason: WEB_ROW_IDS,
  },
  {
    match: /^hamur-grid-list-group-label: the upgrade wrote id again$/,
    states: () => true,
    reason: WEB_ROW_IDS,
  },
  {
    match: /^hamur-grid-list: the upgrade wrote data-empty again$/,
    states: () => true,
    reason:
      "the root's `data-empty` follows the rows it holds, which register when they bind, as the five's rows register in effects",
  },
  {
    match: /^hamur-grid-list-item: the upgrade wrote (?:tabindex|draggable) again$/,
    states: () => true,
    reason: ROVING_STOP,
  },
  {
    match: /-item-indicator: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'an ItemIndicator starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
]

knownDivergences['sortable-list'] = [
  ...(knownDivergences['sortable-list'] ?? []),
  ...(['id', 'aria-describedby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the instructions' id is generated when the Root upgrades, and the Handles are described by it (`aria-describedby`); the server template has neither",
  })),
  NO_HIDDEN_INPUT,
  NO_HIDDEN_INPUT_TYPE,
]
const WEB_TRANSFER_IDS =
  "each side's Label, List and Empty take ids from the side's key, which it generates when it upgrades; the server template has none, so the Filter's `aria-controls` and the List's `aria-describedby` are written then"
knownDivergences['transfer-list'] = [
  ...(knownDivergences['transfer-list'] ?? []),
  NO_HIDDEN_INPUT,
  // By `name`, not `type`: the Filters are inputs of type `search`.
  {
    ...NO_HIDDEN_INPUT_TYPE,
    attribute: 'name',
    reason:
      'a web control has no hidden inputs (one per chosen item under its `name`): its root is a form-associated element whose value reaches the form through `ElementInternals`',
  },
  ...(['id', 'aria-controls', 'aria-describedby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason: WEB_TRANSFER_IDS,
  })),
]
expectedLogs['transfer-list'] = [
  {
    match:
      /^(?:input: the upgrade wrote aria-controls|hamur-transfer-list-list: the upgrade wrote aria-describedby) again$/,
    states: () => true,
    reason: WEB_TRANSFER_IDS,
  },
  {
    match: /^hamur-transfer-list-item: the upgrade wrote (?:tabindex|aria-selected) again$/,
    states: () => true,
    reason: ROVING_STOP,
  },
  {
    match: /^button: the upgrade wrote (?:aria-label|aria-disabled) again$/,
    states: () => true,
    reason:
      "an Action keeps an `aria-label` written on it as the author's when it binds, and is disabled from the items its Lists register then; a server template's are written again with the same values",
  },
  {
    match: /^hamur-transfer-list-empty: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'an Empty starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
]
knownDivergences.virtualizer = [
  ...(knownDivergences.virtualizer ?? []),
  ...(['id', 'aria-labelledby'] as const).map((attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "a group header's id derives from the key the Root generates when it upgrades; the server template has none, nor the group's `aria-labelledby` to it",
  })),
]
const WEB_VIRTUALIZER_MEASURES =
  "the controller measures the scroll element and the rows once the Root is attached, which writes the sizes and the measured rows then (the table layout's `<tbody>` Root and padding rows too), as the five do in their effects after hydrating"
expectedLogs.virtualizer = [
  {
    match:
      /^(?:hamur-virtualizer(?:-spacer|-window|-row)?|tbody|tr): the upgrade wrote style again$|^hamur-virtualizer-(?:row|trailing): the upgrade wrote measured again$/,
    states: () => true,
    reason: WEB_VIRTUALIZER_MEASURES,
  },
]
knownDivergences['data-table'] = [
  ...(knownDivergences['data-table'] ?? []),
  { framework: 'web', attribute: 'id', reason: WEB_ROW_IDS },
]
expectedLogs['data-table'] = [
  {
    match: /^table: the upgrade wrote data-empty again$/,
    states: () => true,
    reason:
      "the table's `data-empty` follows the body rows it holds, which register when the Root binds them, as the five's rows register in effects",
  },
  {
    match: /^hamur-data-table-select-all-checkbox: the upgrade wrote aria-checked again$/,
    states: () => true,
    reason:
      "the SelectAllCheckbox is checked from the body rows, which register when the Root binds them, as the five's rows register in effects",
  },
  {
    match: /^td: the upgrade wrote tabindex again$/,
    states: (state) => state.props.grid === true,
    reason:
      "a grid's tab stop goes to a cell's only control or to the cell, which the cells measure when they bind, as the five's cells do in their effects after hydrating: the server gives it to the first cell of the first selected, else first, body row",
  },
  {
    match: /^hamur-data-table-checkbox-indicator: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'a CheckboxIndicator starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
]
knownDivergences.treegrid = [
  ...(knownDivergences.treegrid ?? []),
  { framework: 'web', attribute: 'id', reason: WEB_ROW_IDS },
]
expectedLogs.treegrid = [
  {
    match: /^hamur-treegrid-row-toggle: the upgrade wrote data-starting-style again$/,
    states: () => true,
    reason:
      'a RowToggle starts its transition when it binds (decision 91), which the five do in their effects after hydrating',
  },
]
expectedLogs['infinite-scroll'] = [
  {
    match: /^hamur-infinite-scroll-article: the upgrade wrote aria-setsize again$/,
    states: () => true,
    reason:
      "the Articles register with the controller when they bind, which writes each one's `aria-setsize` from the count it then knows, as the five's effects do after hydrating",
  },
  {
    match: /^hamur-infinite-scroll: the upgrade wrote data-empty again$/,
    states: () => true,
    reason:
      "the Root's `data-empty` follows the Articles it holds, which register when they bind, as the five's Articles register in effects",
  },
]
knownDivergences.sidebar = (['id', 'aria-controls', 'aria-labelledby'] as const).map(
  (attribute) => ({
    framework: 'web' as const,
    attribute,
    reason:
      "the Panel, a Group's Label and Content, and a MenuItem's SubmenuTrigger, Submenu, Badge and Action take their generated ids when they bind, and the references to them (`aria-controls`, `aria-labelledby`) are written then; the server template has none",
  }),
)
expectedLogs.sidebar = [
  {
    match: /^hamur-sidebar-menu: the upgrade wrote data-level again$/,
    states: () => true,
    reason:
      'a Menu reads its nesting level from the Menus around it when it binds, as the five do in their effects after hydrating',
  },
  {
    match:
      /^hamur-sidebar-resize-handle: the upgrade wrote (?:aria-valuemin|aria-valuemax|aria-valuenow|hidden) again$/,
    states: () => true,
    reason:
      "the ResizeHandle's range and value follow the Panel's measured size and the viewport, which the handle reads when it binds, as the five do in their effects after hydrating",
  },
  {
    match: /^hamur-sidebar-swipe-area: the upgrade wrote hidden again$/,
    states: () => true,
    reason:
      'the SwipeArea is present in the drawer layout only, which the Root decides from `drawerQuery` when it binds; the server renders it absent',
  },
  {
    match:
      /^(?:hamur-sidebar-menu-item(?:-submenu)?: the upgrade wrote data-open|button: the upgrade wrote (?:data-panel-open|aria-expanded)) again$/,
    states: () => true,
    reason:
      "a MenuItem links its Sidebar's instance when it binds, after its first write as an unlinked item, and its open Submenu writes its state again then (in the rail it is a flyout, closed until its trigger is pressed), as the five do in their effects after hydrating",
  },
]

export interface State {
  name: string
  props: Record<string, unknown>
}

const STROKE = {
  points: [
    { x: 10, y: 20, pressure: 0.5 },
    { x: 40, y: 25, pressure: 0.6 },
    { x: 80, y: 15, pressure: 0.4 },
  ],
  pointerType: 'mouse',
}

const VIRT_ROWS =
  '`virtualized` needs the rows themselves (`rows`, `items` or `onItemHighlighted`, and no groups), which a boolean sample cannot give; the primitive reports it in development in every framework'

const RANGE_MULTIPLE =
  "a range calendar's value is one `{ start, end }`; `multiple` makes the calendar read a list of dates, which its sample values are not"

// The web trees (BN-707): the template is the author's markup. An Item's and its Content's ids,
// and the references to them, are written when the elements bind; the Items register with the
// tree then, which gives each its position, its tab stop and whether it is a parent.
const WEB_TREE_IDS =
  "an Item and its Content take their generated ids when they bind, and the Item's `aria-labelledby` names its Content then; the server template has none"
const WEB_TREE_POPUP_IDS =
  "the Items (and a Tree Select Item's Content), the Columns, the Value, the Trigger and the Popup take their generated ids when they bind, and the references to them (`aria-labelledby`, the Popup's `aria-describedby`, a Cascader Item's `aria-owns`) are written then; the server template has none"
const WEB_JSON_IDS =
  "the Root's id prefix is generated when it binds: the Items' and their Contents' ids, the descriptions' ids and the references to them (`aria-labelledby`, `aria-describedby`) are written then; the server template has none"
const WEB_TREE_ABSENT =
  "an absent web part keeps its element, `hidden` (the README's known differences), where the five render nothing: a closed Group, an unselected Item's Indicator, a Toggle before the Items register, the Empty, a Cascader's Clear without a value, a JSON row's Key without a key"
const WEB_TREE_REGISTER =
  "the Items register with the tree when they bind: their position and set size, the tab stop, the leaf and parent state (the Toggle, a Group's open state and its transition) and the empty state are written then, as the five do in their effects after hydrating"
const WEB_TREE_TRIGGER =
  "the Trigger's attributes are the picker's (`aria-haspopup`, `aria-expanded`, `aria-disabled`, `aria-readonly`, `aria-required`), which the picker writes over the Popover Trigger's own once both bind; a Cascader's Trigger is named by its Label and its Value once their ids are written"
for (const id of ['tree', 'tree-select', 'cascader', 'json-tree-view']) {
  const popup = id === 'tree-select' || id === 'cascader'
  const json = id === 'json-tree-view'
  knownDivergences[id] = [
    ...(knownDivergences[id] ?? []),
    ...(id === 'cascader'
      ? (['id', 'aria-labelledby', 'aria-describedby', 'aria-owns'] as const)
      : id === 'json-tree-view'
        ? (['id', 'aria-labelledby', 'aria-describedby'] as const)
        : popup
          ? (['id', 'aria-labelledby', 'aria-describedby'] as const)
          : (['id', 'aria-labelledby'] as const)
    ).map((attribute) => ({
      framework: 'web' as const,
      attribute,
      reason: popup ? WEB_TREE_POPUP_IDS : json ? WEB_JSON_IDS : WEB_TREE_IDS,
    })),
    ...(id === 'cascader'
      ? (['span', 'div', 'button'] as const)
      : json
        ? (['span', 'div', 'bdi'] as const)
        : (['span', 'div'] as const)
    ).map((extra) => ({
      framework: 'web' as const,
      extra,
      attribute: 'hidden',
      alone: true,
      reason: WEB_TREE_ABSENT,
    })),
    ...(json ? [] : [NO_HIDDEN_INPUT]),
    // A `multiple` value's entries are named hidden inputs; the popup's search input has no name.
    ...(popup
      ? [
          {
            framework: 'web' as const,
            element: 'input',
            attribute: 'name',
            reason: NO_HIDDEN_INPUT_TYPE.reason,
          },
        ]
      : []),
  ]
  expectedLogs[id] = [
    ...(expectedLogs[id] ?? []),
    {
      match:
        /^hamur-(?:json-)?tree(?:-[a-z-]+)?: the upgrade wrote (?:aria-posinset|aria-setsize|aria-checked|aria-expanded|tabindex|hidden|style|data-[a-z-]+) again$/,
      states: () => true,
      reason: WEB_TREE_REGISTER,
    },
    ...(json
      ? [
          {
            match: /^hamur-virtualizer(?:-spacer|-window)?: the upgrade wrote style again$/,
            states: (state: State) => state.props.virtualized === true,
            reason: WEB_VIRTUALIZER_MEASURES,
          },
        ]
      : []),
    ...(popup
      ? [
          {
            match:
              /^button: the upgrade wrote (?:aria-haspopup|aria-expanded|aria-disabled|aria-readonly|aria-required|aria-labelledby) again$/,
            states: () => true,
            reason: WEB_TREE_TRIGGER,
          },
          {
            match: /^button: the upgrade wrote data-starting-style again$/,
            states: () => true,
            reason:
              "the Clear, shown while there is a value, starts its transition when it binds, as the five's presence does after hydrating",
          },
        ]
      : []),
  ]
}

const NO_SAMPLES =
  'a controlled key of a kind whose values a descriptor cannot give (a string, number or any value), and its samples give none'

const unsampled = (names: string[]) => Object.fromEntries(names.map((name) => [name, NO_SAMPLES]))

const NO_CHILDREN_FUNCTION = [
  {
    framework: 'web' as const,
    prop: 'valueChildren',
    reason:
      "a web value part has no children function (an element's children are markup): it shows the formatted value",
  },
]

/** The five framework packages, for a state space the web package cannot render yet. */
const FIVE: Framework[] = ['react-next', 'vue', 'svelte', 'angular', 'solid']

const WEB_DEFAULT_OPEN = {
  framework: 'web' as const,
  prop: 'defaultOpen',
  reason:
    "a web picker's Popover is an element its root adds when it upgrades, which reads `default-open` then: the server template is the closed picker, and the popup opens on the client",
}

const WEB_NO_FIELD = {
  framework: 'web' as const,
  prop: 'field',
  reason:
    "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
}

export const residues: Record<string, Residue> = {
  switch: {
    fixed: { name: 'agree', value: 'yes' },
    single: ['nativeButton'],
  },
  popover: { single: ['announce'] },
  tooltip: {
    single: ['disableHoverablePopup'],
  },
  popconfirm: {},
  // The web server template has no builder for it yet, so the web column does not render it.
  citation: { frameworks: FIVE },
  'truncated-text': {
    unrendered: [
      {
        framework: 'web',
        prop: 'truncate',
        value: 'middle',
        reason:
          "the web server markup is the author's string; the element splits it into the two runs of `truncate=\"middle\"` when it upgrades",
      },
    ],
  },
  // The web server template has no presence builder yet (BN-554), so the web column does not render it.
  presence: { frameworks: FIVE },
  'preview-card': {},
  dialog: {},
  toast: {
    modes: [{ prop: 'priority', values: ['low', 'high'] }],
    options: [{ prop: 'type', values: [undefined, 'success'] }],
    switches: ['limited'],
  },
  'alert-dialog': {
    from: 'dialog',
    single: ['disablePointerDismissal'],
  },
  drawer: {
    skip: { ...unsampled(['snapPoint']) },
    single: ['snapToSequentialPoints'],
  },
  separator: {},
  button: {},
  input: {
    fixed: { name: 'city' },
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  toggle: {
    fixed: { value: 'a' },
    unrendered: [
      {
        framework: 'web',
        prop: 'nativeButton',
        value: false,
        reason:
          "the web Toggle renders the element the option asks for: a `<span>` with `nativeButton` false, where the five render the builder's `<button>` and its development warning",
      },
    ],
  },
  // On web an absent part keeps its element with `hidden` where the five render none, and the
  // server template has no presence yet (BN-554), so the web column does not render it.
  avatar: {
    frameworks: FIVE,
    modes: [{ prop: 'src', values: [undefined, 'avatar.png'] }],
    options: [{ prop: 'delay', values: [undefined, 0, 100] }],
  },
  // `label` renders a Label (named by the root only once the client binds it); `valueChildren`
  // gives the Value a children function.
  progress: {
    unrendered: NO_CHILDREN_FUNCTION,
  },
  // `keepMounted` and `hiddenUntilFound` are the Panel's; `triggerDisabled` disables the Trigger.
  collapsible: {},
  // Items `a` and `b`; `keepMounted` and `hiddenUntilFound` are the root's, `itemDisabled`
  // disables `b`.
  accordion: {
    single: ['loopFocus', 'multiple', 'orientation'],
  },
  // On the server nothing is measured: a scrollbar renders only with `keepMounted`, the corner never.
  'scroll-area': {},
  // `nested` puts the provider inside one that sets the other values, which it replaces. The
  // markup is a reader below the provider (a `useDirection` probe, a Tabs indicator), which the web
  // package has no counterpart of yet: the provider element itself writes no attribute.
  'direction-provider': {
    frameworks: FIVE,
  },
  'csp-provider': {
    frameworks: FIVE,
  },
  meter: {
    unrendered: NO_CHILDREN_FUNCTION,
  },
  // `keepMounted` is the Indicator's; `field` renders the checkbox in a Field with a label.
  // On web an absent part keeps its element with `hidden` where the five render none, and the
  // server template has no presence yet (BN-554), so the web column does not render it.
  checkbox: {
    frameworks: FIVE,
    fixed: { name: 'agree', value: 'yes' },
    single: ['parent'],
    skip: {
      nativeButton:
        'Checkbox.Root renders a `<span>`, so `nativeButton` true is the development warning the Button rules give, in every framework',
    },
  },
  // `parent` adds a parent checkbox (and `allValues`), `childDisabled` disables the first child,
  // `field` renders the group in a named Field with a label.
  // On web the server template renders each part on its own (`renderAttributes`): a part that
  // reads its group, Field or Form (a radio's checked state, the label ids) has none yet (BN-554).
  'checkbox-group': {
    frameworks: FIVE,
  },
  // A range value renders two indexed thumbs; `label` renders a Slider.Label and `field` the
  // slider in a Field with a label and a description.
  slider: {
    single: ['thumbCollisionBehavior'],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // `match` is the Error's; `item` adds a Field.Item with its own Label and Description.
  // On web the server template renders each part on its own (`renderAttributes`): a part that
  // reads its group, Field or Form (a radio's checked state, the label ids) has none yet (BN-554).
  field: {
    frameworks: FIVE,
    fixed: { name: 'email' },
    modes: [{ prop: 'match', values: [undefined, true, 'valueMissing'] }],
    single: ['validationMode'],
  },
  // `legend` renders a Legend, `field` a Field inside, `parentDisabled` an enclosing disabled Fieldset.
  // On web the server template renders each part on its own (`renderAttributes`): a part that
  // reads its group, Field or Form (a radio's checked state, the label ids) has none yet (BN-554).
  fieldset: {
    frameworks: FIVE,
  },
  // `errors` gives the Form an external error for its Field.
  // On web the server template renders each part on its own (`renderAttributes`): a part that
  // reads its group, Field or Form (a radio's checked state, the label ids) has none yet (BN-554).
  form: {
    frameworks: FIVE,
    options: [{ prop: 'noValidate', values: [undefined, false, true] }],
  },
  // On web the server template renders each part on its own (`renderAttributes`): the Input's
  // formatted value and the Field's label ids need the root around it (BN-554).
  'number-field': {
    frameworks: FIVE,
    fixed: { name: 'amount' },
    single: ['allowOutOfRange', 'allowWheelScrub', 'snapOnStep'],
  },
  // Four inputs; `field` renders them in a Field with a label and a description.
  'otp-field': {
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
    fixed: { length: 4 },
    single: ['autoSubmit', 'validationType'],
  },
  // A RadioGroup of two radios, `a` and `b`; `disabled`, `readOnly`, `required` and `nativeButton`
  // (on a `<button>`) are `a`'s, `keepMounted` both Indicators', and `field` renders it in a Field
  // with a label and a description.
  // On web the server template renders each part on its own (`renderAttributes`): a part that
  // reads its group, Field or Form (a radio's checked state, the label ids) has none yet (BN-554).
  radio: {
    frameworks: FIVE,
    fixed: { name: 'letter' },
    modes: [
      { prop: 'value', values: ['a', 'b'] },
      { prop: 'defaultValue', values: [undefined, 'a'] },
    ],
  },
  // Three toggles `a`, `b` and `c`; `itemDisabled` disables `b`.
  'toggle-group': {},
  // A Toolbar of a button, a group (`groupDisabled`) with a button and an input, a separator and a
  // link; `itemDisabled` and `focusableWhenDisabled` are the first button's.
  toolbar: {},
  // Tabs `a`, `b` and `c` with a panel each and an indicator; `itemDisabled` disables `b`,
  // `keepMounted` and `activateOnFocus` are every panel's and the list's.
  tabs: {},
  // A RadioGroup of `a` and `b`, with the flags on the group; `itemDisabled` disables `b`, `field`
  // wraps it in a Field with a label and a description.
  // On web the server template renders each part on its own (`renderAttributes`): a part that
  // reads its group, Field or Form (a radio's checked state, the label ids) has none yet (BN-554).
  'radio-group': {
    frameworks: FIVE,
  },
  // An Indicator and the Items `a` and `b` in a Root named by `aria-label`; `field` puts it in a
  // Field with a label and a description, `itemDisabled` disables `b`, and `prehydrate` gives the
  // Indicator `renderBeforeHydration`.
  'segment-group': {
    single: ['orientation', 'required'],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // A Listbox of `a` and `b`, a group with a label and `c`, a separator and the empty content;
  // `itemDisabled` disables `b`, `keepMounted` is every indicator's.
  listbox: {
    fixed: { 'aria-label': 'Letters' },
    single: ['multiple', 'disallowEmptySelection', 'loopFocus', 'virtualized'],
  },
  // A Select of `a` and `b`, a separator and a group with a label and `c`, with a label, the value
  // and the icon in the trigger; `itemDisabled` disables `b`. The portal is client-only, so an open
  // Select's server markup is the closed one's. Every framework renders Select from the primitive.
  select: {
    single: ['modal', 'multiple', 'highlightItemOnHover'],
  },
  // A Combobox of `a`, `b` and `c` (the `items` prop) with an input group of the labelled input,
  // the clear button and the trigger with its icon, and the empty state; `itemDisabled` disables
  // `b`. The portal is client-only, so an open Combobox's server markup is the closed one's. React,
  // Angular, Svelte, Vue and Solid render Combobox from the primitive too (BN-490).
  combobox: {
    skip: { ...unsampled(['inputValue']) },
    single: [
      'highlightItemOnHover',
      'loopFocus',
      'inline',
      'modal',
      'grid',
      'virtualized',
      'multiple',
      'openOnInputClick',
    ],
  },
  // The Combobox's input group and items in an Autocomplete, whose value is the input's.
  autocomplete: {
    single: [
      'highlightItemOnHover',
      'loopFocus',
      'inline',
      'modal',
      'grid',
      'virtualized',
      'mode',
      'keepHighlight',
      'openOnInputClick',
      'submitOnItemClick',
    ],
  },
  // A MentionInput of a labelled input and a popup of `Alice`, `Bob` and `Carol` (the `items`
  // prop), the arrow and the empty state; `itemDisabled` disables `Bob`. The portal and the caret
  // anchor are client-only, so the server markup is the input's alone.
  'mention-input': {
    modes: [
      { prop: 'value', values: ['', 'Hi @al'] },
      { prop: 'defaultValue', values: [undefined, 'Hi'] },
    ],
    single: [
      'highlightItemOnHover',
      'loopFocus',
      'grid',
      'virtualized',
      'autoHighlight',
      'keepHighlight',
    ],
  },
  'token-field': {
    single: [
      'highlightItemOnHover',
      'loopFocus',
      'grid',
      'virtualized',
      'autoHighlight',
      'keepHighlight',
    ],
  },
  // A Menu of a plain, a link, a checkbox and two radio items, a separator, a group with a label
  // and a submenu; `itemDisabled` disables the second item, `keepMounted` is the portal's, and
  // `filter` wraps it in a FilterProvider with an input and the empty state. The portal is
  // client-only, so an open menu's server markup is the trigger's. React, Vue, Svelte, Angular and Solid render
  // Menu from the primitive.
  menu: {
    modes: [
      { prop: 'open', values: [false, true] },
      { prop: 'defaultOpen', values: [undefined, true] },
    ],
    single: ['loopFocus', 'orientation', 'closeParentOnEsc', 'highlightItemOnHover'],
  },
  // The Menu's items in a ContextMenu, whose trigger is the area.
  'context-menu': {
    from: 'menu',
    modes: [
      { prop: 'open', values: [false, true] },
      { prop: 'defaultOpen', values: [undefined, true] },
    ],
    single: ['modal', 'loopFocus', 'orientation', 'closeParentOnEsc', 'highlightItemOnHover'],
  },
  // A Menubar of two menus, File and Edit, with the Menu's items; `menuDisabled` disables Edit,
  // `defaultOpen` opens File.
  menubar: {},
  // A NavigationMenu of two items with a trigger, an icon and a content of links, and a top-level
  // link; `triggerDisabled` disables the second trigger, `keepMounted` is the contents' and the
  // portal's. The portal is client-only, so an open menu's server markup is the list's, with the
  // kept contents in place.
  'navigation-menu': {
    modes: [
      { prop: 'value', values: [null, 'item-1'] },
      { prop: 'defaultValue', values: [undefined, 'item-1'] },
    ],
  },
  // An Input, a Toggle and its Indicator; `field` renders them in a Field with a label and a
  // description.
  'password-input': {
    unrendered: [WEB_NO_FIELD],
  },
  // An Icon, an Input and a Clear (`keepMounted` its own); `field` renders them in a Field with a
  // label and a description.
  'search-field': {
    unrendered: [WEB_NO_FIELD],
  },
  // An Input and a Guide; `field` renders them in a Field with a label and a description.
  'masked-input': {
    single: ['overwrite', 'formatOnBlur'],
    unrendered: [WEB_NO_FIELD],
  },
  // A Symbol (with `currencyPlacement="outside"`) and an Input; `field` renders them in a Field
  // with a label and a description.
  'currency-input': {
    single: ['formatOnBlur', 'fixedDecimalEntry'],
    unrendered: [WEB_NO_FIELD],
  },
  // One textarea, named by `aria-label`; `rows` comes from the first text.
  'textarea-autosize': {},
  // A Preview, an Input and, with `triggers`, the three triggers, submitted as `displayName`;
  // `field` renders them in a Field with a label and a description, else they take `aria-label`.
  editable: {
    fixed: { name: 'displayName', placeholder: 'Add a name' },
    switches: ['defaultEditing'],
    skip: { ...unsampled(['inputValue', 'editing']) },
    single: ['activationMode', 'submitMode', 'selectOnFocus', 'autoResize'],
    unrendered: [WEB_NO_FIELD],
  },
  // Five stars, Value and Clear; `field` renders them in a Field with a label and a description.
  rating: {
    single: ['allowClear', 'previewOnHover', 'loopFocus', 'orientation'],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // Five stars; `named` gives the Root an `aria-label` in place of the formatted one.
  'rating-display': {},
  // The span and its text, under the author's style or none.
  'visually-hidden': {
    modes: [{ prop: 'style', values: [undefined, { color: 'red' }] }],
  },
  // The hidden link (the server knows no focus or press), to the default target or another.
  'skip-nav-link': {},
  // The text of `stickyTree`, on either edge, with no target or with a `revealTarget` of `null`.
  sticky: {},
  // The Bar with its text, Discard and Save, and the Status beside it (`saveBarTree`).
  'save-bar': {},
  // The three Rows of `headerTree`.
  header: {},
  // Install with Options below it, and Usage (`tableOfContentsTree`).
  'table-of-contents': {},
  // The hidden root and its two empty regions.
  'live-announcer': {
    modes: [{ prop: 'style', values: [undefined, { color: 'red' }] }],
  },
  // A QR code of a Frame and its Pattern; `overlay` adds an Overlay, `download` a DownloadTrigger
  // named by its text. The long value does not fit (overflow).
  'qr-code': {
    single: ['boostErrorCorrection'],
  },
  // Two entries with their Indicators and Items; `label` adds the group Label.
  'meter-group': {},
  // As MeterGroup, with `null` (indeterminate) and a complete total.
  'progress-group': {},
  // A Clipboard of an Input, a Value and a Trigger with an Indicator; `label` adds a Label (which
  // names the Input and the Trigger only once the client binds them), `text` gives the Trigger
  // text, which names it in place of `labels.copy`.
  clipboard: {},
  // A Root with a Face.
  'agent-avatar': {},
  // A Dropzone (with `trigger`, a Trigger inside it), the List of the value's files, each with
  // its preview, name, size, error and remove button, the rejected List and, with `clear`, a
  // Clear; the files are made from the names of the mode's value (`multiple`, so two fit),
  // and `field` renders the Root in a Field with a label and a description.
  'file-upload': {
    fixed: { multiple: true },
    options: [{ prop: 'openOnPress', values: [undefined, false] }],
    single: ['directory', 'allowDrop', 'allowPaste', 'preventDocumentDrop'],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
      {
        framework: 'web',
        prop: 'value',
        reason:
          'a web List renders its `<template>` for each file when it binds: a server template has no `File` to render an Item for',
      },
      {
        framework: 'web',
        prop: 'defaultValue',
        reason:
          'a web List renders its `<template>` for each file when it binds: a server template has no `File` to render an Item for',
      },
    ],
  },
  // Search, categories, the grid of the tree's data, the active emoji and a skin tone; the booleans after the first two vary one at a time.
  // Not on Angular: its neutral layer places the status region and the hidden input after the first render, which a server render skips.
  'emoji-picker': {
    frameworks: ['react-next', 'vue', 'svelte', 'solid', 'web'],
    single: ['required', 'readOnly', 'keepSearchFocus', 'virtualized'],
  },
  // Three rows (none with `empty`), each with its content, handle, indicator, text, description
  // and a button, in a Group with its label with `grouped`, then the Empty part; `itemDisabled`
  // disables the first row. A `multiple` list takes the value as an array.
  'grid-list': {
    single: ['disallowEmptySelection', 'selectOnPress', 'orientation', 'loopFocus'],
    skip: { virtualized: VIRT_ROWS },
  },
  // A List of one Item per entry of the value, each with a Handle and both MoveButtons;
  // `itemDisabled` disables the first. `field` renders it in a Field with a label and a
  // description, else the Root takes `aria-label`. Empty `labels.instructions` drops the
  // Two root Items, the first with a Group of two; `expanded` opens it by default, `keepMounted`
  // keeps its Group while closed, `itemDisabled` disables the second root Item.
  tree: {
    skip: { ...unsampled(['expanded']), virtualized: VIRT_ROWS },
    single: [
      'cascadeValue',
      'selectable',
      'disallowEmptySelection',
      'expandOnPress',
      'loopFocus',
      'allowMove',
      'required',
    ],
  },
  // The Heading, the three navigation buttons, then the Grid of the view (the header row, the
  // all-day row and the body rows, each Slot with its Events and handles, the NowIndicator; the
  // month's weeks with a MoreButton) or the Agenda's days with Empty; `selected` gives a value,
  // `empty` no events, `labelled` the Grid an `aria-label`.
  scheduler: {
    switches: ['selected', 'empty', 'labelled'],
    skip: { ...unsampled(['date', 'value']) },
    single: ['fixedWeeks'],
  },
  // A Label (else a Field with a label and a description), a Trigger with Value and Icon, Clear,
  // and a Popup of the Input, the Columns (two root items, three levels under the first), Empty
  // and Status; `inline` renders the Input, the Columns and Empty with no popup.
  cascader: {
    switches: ['defaultOpen'],
    skip: { ...unsampled(['inputValue']), virtualized: VIRT_ROWS },
    unrendered: [WEB_NO_FIELD, WEB_DEFAULT_OPEN],
    single: [
      'cascade',
      'cascadeValue',
      'disallowEmptySelection',
      'allowParentSelection',
      'expandOnHover',
      'loopFocus',
    ],
  },
  // The Trigger with its Value and Icon, a Clear, and the closed popup with an Input, a Tree of
  // two root Items (the first with a Group of two), Empty and Status. `field` renders it in a
  // Field with a label and a description, else the Trigger takes `aria-label`.
  'tree-select': {
    switches: ['defaultOpen'],
    skip: { ...unsampled(['expanded', 'inputValue']), virtualized: VIRT_ROWS },
    unrendered: [WEB_NO_FIELD, WEB_DEFAULT_OPEN],
    single: [
      'cascade',
      'cascadeValue',
      'selectable',
      'disallowEmptySelection',
      'expandOnPress',
      'loopFocus',
    ],
  },
  // A JSON object of a string, an array, a number and a boolean, each row with its Toggle, Value
  // and Count (and its Key with `keyed`), or an empty object with `empty`.
  'json-tree-view': {
    skip: { ...unsampled(['expanded']) },
    single: ['queryTarget', 'loopFocus'],
  },
  // A Header row (a SelectAllCheckbox with `checkboxes` and `multiple`, two sortable
  // ColumnHeaders), two body rows (a RowCheckbox with `checkboxes`, a RowHeader and a Cell) or the
  // Empty row with `empty`, and a Footer row; `columns` sets `columnCount` and each `columnIndex`.
  'data-table': {
    options: [{ prop: 'selection', values: [undefined, 'a'] }],
    skip: { ...unsampled(['value']), virtualized: VIRT_ROWS },
    single: ['allowUnsorted', 'disallowEmptySelection', 'selectOnPress'],
  },
  // A Header row (a SelectAllCheckbox with `checkboxes` and `multiple`, two columns), the `src`
  // and `README.md` body rows (`expanded` opens `src` to `index.ts`; a RowCheckbox with
  // `checkboxes`) or no rows with `empty`; `columns` sets `columnCount` and each `columnIndex`.
  treegrid: {
    skip: { ...unsampled(['value', 'expanded', 'sort']), virtualized: VIRT_ROWS },
    single: ['selectOnPress', 'disallowEmptySelection', 'expandOnPress', 'cascade', 'cascadeValue'],
  },
  // A Trigger (its `step` the second with `triggerStep`) and the Portal with the Backdrop, the
  // Spotlight and the Positioner holding the Popup and every part of a step. No framework renders a
  // portal on the server: an open tour's server markup is the Trigger, the client side its layers.
  tour: {
    single: [
      'disablePointerDismissal',
      'disableTargetInteraction',
      'keyboardNavigation',
      'describeTarget',
      'missingTarget',
    ],
  },
  // The Media and every control: the Play, two Seek buttons, the Seek with its Buffered bar and
  // Thumb, two Times, the Mute, the Volume, the Captions, picture-in-picture and fullscreen
  // buttons, and the Error. The server knows the settings only, not the element.
  'media-player': {
    modes: [
      { prop: 'muted', values: [false, true] },
      { prop: 'defaultMuted', values: [false, true] },
    ],
    single: ['keyboardShortcuts'],
  },
  // A Source and a Target, each with its Label, a Filter (`filters`), the List of its items and
  // Empty, and the four move Actions (two reorder Actions with `reorderable`).
  'transfer-list': {
    options: [{ prop: 'selection', values: [undefined, ['Leather seats']] }],
    single: ['moveOnDoubleClick'],
    unrendered: [WEB_NO_FIELD],
  },
  // instructions.
  'sortable-list': {
    single: ['dragActivator'],
    unrendered: [WEB_NO_FIELD],
  },
  // A start Sentinel and an end Sentinel, each with its Trigger, Loading, Error and End, around a
  // Feed of three Articles (none with `articles` false); the third has an `index`.
  'infinite-scroll': {
    modes: [
      { prop: 'loading', values: [undefined, true] },
      { prop: 'error', values: [true] },
    ],
    switches: ['loadingStart'],
    single: ['orientation'],
  },
  // 40 items (or 4 groups of 10 with headers) drawn from `initialItemCount` on the server; the
  // table layout is a `<tbody>` in a `<table>`, the grid has 3 columns. `trailing` adds content
  // after the rows.
  virtualizer: {
    switches: ['grouped', 'trailing'],
    single: ['anchor'],
  },
  // Viewport, Image, Area with its Grid and eight Handles, and Status; the server has measured no
  // image, so the Area is absent and the model is the options'. `field` wraps it in a Field.
  'image-cropper': {
    modes: [
      { prop: 'value', values: [null, { x: 10, y: 20, width: 100, height: 50 }] },
      { prop: 'defaultValue', values: [undefined, { x: 0, y: 0, width: 40, height: 40 }] },
    ],
    single: ['restrictToImage', 'wheelZoom', 'pinchZoom'],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // Five levels through a Collection, the last a Page or, with `active`, an active Link;
  // `collapsed` gives the Collection `maxItems` 3 (an Ellipsis for two levels), `named` the Root
  // an `aria-label` in place of `labels.root`.
  breadcrumb: {},
  // First, Previous, the Collection's Items and Ellipses, Next, Last, Value, Status and
  // PageSize; `link` gives the Root `getPageHref`, `roving` `focusMode="roving"`, and `unknown`
  // leaves the number of pages out (no Last, `hasNextPage`).
  pagination: {
    skip: { ...unsampled(['pageSize']) },
    single: ['fixedItems', 'hasNextPage', 'focusMode', 'orientation', 'loopFocus'],
  },
  // A five-minute countdown or stopwatch, an icon-only toggle and a reset; `elapsed` builds the
  // run, `label` names the Value with a Label (else `aria-label`), `segments` draws Segments.
  timer: {
    fixed: { duration: 300000 },
    modes: [
      { prop: 'elapsed', values: [0, 60000] },
      { prop: 'defaultElapsed', values: [undefined, 60000] },
    ],
    skip: { ...unsampled(['value']) },
    single: ['autoStart', 'largestUnit'],
  },
  // Five Items (the third pinned) and an Indicator: the server hides by render order past the cap,
  // from the collapse side; `renderBeforeHydration` adds the markers and the script.
  'overflow-list': {},
  // Three steps with Indicators, Titles, a Description on the second, Separators, Panels, Previous,
  // Next and Value; `completed` completes the first, `invalid` marks the second, `href` gives
  // `getStepHref` (links in 'list'), `keepMounted` keeps the hidden Panels.
  stepper: {
    single: ['loopFocus'],
  },
  // A trap around a field and a button; the guards render while it is active.
  'focus-trap': {},
  // Three Items, the third disabled; `grid` lays them out in two columns.
  composite: {
    modes: [
      { prop: 'highlightedIndex', values: [1] },
      { prop: 'defaultHighlightedIndex', values: [undefined, 2] },
    ],
    single: ['loopFocus', 'enableHomeAndEndKeys', 'dense', 'typeahead', 'stopEventPropagation'],
  },
  // Panels a (30 by default, collapsible) and b (sized by the fallback share) with a Separator,
  // and a third Panel with a px `defaultSize` that waits for a measurement under `pending`.
  splitter: {},
  // The hero: a Trigger, a Panel of a Header, a Nav of a Group (Label, Trigger, Action) with an
  // active item and an open submenu, a Footer and a Close; a ResizeHandle and a SwipeArea.
  // The wide layout: the server has no viewport, and the web upgrade's page would match the
  // default `drawerQuery`.
  sidebar: { fixed: { drawerQuery: null } },
  // Two Triggers, the Portal with the Backdrop and the Popup: a Title, Close, Previous, Next, the
  // Value, the zoom buttons, the Viewport's Slides of the items it keeps with their Images, and
  // two Thumbnails, over three items.
  lightbox: {
    skip: Object.fromEntries(
      ['minZoom', 'maxZoom', 'zoomStep', 'autoplayInterval'].map((name) => [
        name,
        'a number the gestures and the slideshow read in the browser; the server markup does not depend on it',
      ]),
    ),
    single: [
      'pinchZoom',
      'doubleTapZoom',
      'swipe',
      'swipeToClose',
      'wheelZoom',
      'disablePointerDismissal',
      'playing',
      'orientation',
    ],
  },
  // A Caption, the month header row, one row per weekday with its header and its days over three
  // months, the Legend with five items and the ActiveDay (`calendarHeatmapTree`).
  'calendar-heatmap': {},
  // An Input with its key description and a Submit with its text (`promptInputTree`).
  'prompt-input': {},
  // An Input with its key description, the Ghost, the Accept with its text and the status region (`inlineCompletionTree`).
  'inline-completion': {},
  // Before and After with text, the Divider and a named Handle (`imageCompareTree`).
  'image-compare': {},
  // Home active, Inbox with a Badge and Profile, each Link with an Icon and a Label (`bottomNavigationTree`).
  'bottom-navigation': {},
  // Two Sections, the List with an enabled, a disabled and an enabled Item, and the absent Bubble (`alphabetIndexTree`).
  'alphabet-index': {},
  // Rows with a Handle, MoveButtons and a Remove, then Add and Undo (`repeaterTree`).
  repeater: {},
  // Three hours of seven days with the header rows, ActiveCell and a Legend of five (`availabilityGridTree`).
  'availability-grid': {},
  // A day's heading, two messages of the reader's own, the unread marker and two replies, the first with three branches (`messageThreadTree`).
  'message-thread': {
    unrendered: [
      {
        framework: 'web',
        prop: 'renderBeforeHydration',
        reason: 'the web elements have no prehydration script: they scroll once they upgrade',
      },
    ],
  },
  // Number with its Brand, Expiry and Cvc; `field` renders each in a Field with a label and a
  // description, else they take `aria-label`.
  'payment-card': {
    options: [
      { prop: 'number', values: [undefined, '4111111111111111'] },
      { prop: 'expiry', values: [undefined, '1229'] },
      { prop: 'cvc', values: [undefined, '123'] },
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // The Status and the Region with an outage and a release, each with its Close (`announcementBannerTree`).
  'announcement-banner': {},
  // A PlayControl, an Image with an `alt`, and the Still, which the server never renders (`animatedImageTree`).
  'animated-image': {
    fixed: { src: '/cat.gif' },
    options: [{ prop: 'stillSrc', values: [undefined, '/cat.png'] }],
  },
  // The root Level and the Levels Men and Shoes, each with its Back and Title (`drillDownMenuTree`).
  'drill-down-menu': {},
  // Code active, Issues with its count, Settings and the Indicator; `prehydrate` adds its script (`sectionNavTree`).
  'section-nav': {},
  // A named Viewport of three Items, the last pending, JumpToEnd and the Status (`logTree`).
  log: {
    unrendered: [
      {
        framework: 'web',
        prop: 'renderBeforeHydration',
        reason: 'the web elements have no prehydration script: they scroll once they upgrade',
      },
    ],
  },
  // The Indicator and two labelled Columns (`wheelPickerTree`), the first of which takes the options.
  'wheel-picker': {},
  // A Trigger with its Time, the Panel with a Viewport and the Status (`reasoningDisclosureTree`).
  'reasoning-disclosure': {
    single: ['openWhileRunning', 'closeWhenDone', 'disabled'],
  },
  // A start Actions with one Action, the Content with its Trigger and an end Actions with two, the
  // second a full swipe (`swipeActionsTree`).
  'swipe-actions': {},
  // A Root with its Link (`linkCardTree`).
  'link-card': {},
  // A List of two Items and a Detail with its Back, Title and Empty (`listDetailTree`).
  'list-detail': {},
  // A Content and an Overlay, each with text, and the status region (`loadingOverlayTree`).
  'loading-overlay': {},
  // Field and Root with every part (`voiceRecorderTree`).
  'voice-recorder': {
    skip: {
      value: 'a recording holds a `File`, which a server state cannot carry: the take is client-only',
    },
    unrendered: [WEB_NO_FIELD],
  },
  // A Search with its Input, the Count, Previous, Next, the Content and the status region (`searchHighlightTree`).
  'search-highlight': {},
  // The parts the Root renders (`rollingNumberTree`): a currency, so a text stands before the run.
  'rolling-number': {
    fixed: { locale: 'en-US', format: { style: 'currency', currency: 'USD' } },
    modes: [{ prop: 'value', values: [1234.5, -5] }],
  },
  // Idle, as the server renders it: the StartTrigger and the empty status (`cameraCaptureTree`).
  'camera-capture': {},
  // A named Root of three items with its bar, controls, Viewport and zones (`storiesTree`).
  stories: {},
  // The Viewport with its Content, the six buttons, Value, the instructions and the status region (`zoomableViewTree`).
  'zoomable-view': {},
  // A Trigger with its Flag, CallingCode and Icon, the Input and the popup of every region; `field` renders them in a Field with a label and a description, `inPlace` puts the Positioner in the Root.
  'phone-input': {
    unrendered: [WEB_NO_FIELD],
  },
  // An open panel with a position and a size, every part, and a closed one for its Trigger.
  'floating-panel': {
    fixed: { defaultPosition: { x: 40, y: 30 }, defaultSize: { width: 320, height: 240 } },
    modes: [
      { prop: 'stage', values: ['maximized', 'minimized'] },
      { prop: 'defaultStage', values: [undefined] },
    ],
  },
  // Four Slides, Previous, Next, the AutoplayControl (present with `autoplay`), two Tabs with `tabs`
  // and the Value; the slides register once bound, so the server renders them unindexed.
  carousel: {
    single: ['align', 'snapType', 'playing', 'mouseDrag', 'offscreenSlides', 'scrollBehavior'],
  },
  // Label, Control with an Indicator, four Markers and the Thumb, then the Value; `label` renders
  // an AngleSlider.Label (an external `aria-labelledby` otherwise), `field` a Field around it.
  'angle-slider': {
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // One swatch; `named` gives it an `aria-label`, `picker` renders it in a ColorPicker.Root.
  'color-swatch': {},
  // Three Items; `named` gives the first an `aria-label`, `field` renders a Field around the Root,
  // `picker` a ColorPicker.Root.
  'color-swatch-picker': {
    single: ['loopFocus'],

    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // A PlayControl with `control`, a Viewport and a Content of two links: the server renders the
  // original only, unmeasured, with no motion.
  marquee: {},
  // Area, hue and alpha sliders, Wheel, Input, a red ChannelInput, Swatch, Value and EyeDropper,
  // inline or, with `trigger`, in a closed popup behind a Trigger; `field` renders a Field around
  // the Root, else the Root takes `aria-label`.
  'color-picker': {
    fixed: { name: 'color' },

    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // A Control with a Guide and the Strokes, then Clear, Undo and Redo, submitted as `signature`;
  // `field` renders them in a Field with a label and a description, else the Control takes
  // `aria-label`.
  'signature-pad': {
    modes: [
      { prop: 'value', values: [[], [STROKE]] },
      { prop: 'defaultValue', values: [undefined, [STROKE]] },
    ],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // Tags `a`, `b` and `c`, each with its content, text and remove button, and the Empty part;
  // `tagDisabled` disables `a`, `empty` renders no tag, `onRemove` gives the Root one, and a
  // `multiple` value is the mode's value in an array.
  'tag-group': {
    fixed: { 'aria-label': 'Filters' },
    single: ['disallowEmptySelection', 'selectOnPress', 'loopFocus'],
  },
  // A List of one Tag per entry of the value, each with its content, text, edit input and remove
  // button, then the Input and, with `clear`, the Clear; `field` renders them in a Field with a
  // label and a description, else the List takes `aria-label`.
  'tags-input': {
    skip: { ...unsampled(['inputValue']) },
    single: ['addOnBlur', 'allowDuplicates', 'allowMove', 'loopFocus'],
    unrendered: [
      {
        framework: 'web',
        prop: 'field',
        reason:
          "the web server template renders each part on its own (`renderAttributes`), without the Field's label and description ids (BN-554)",
      },
    ],
  },
  // The Root with its Input (every segment) and, with `clear`, a Clear; `field` renders them in a
  // Field with a label and a description, else the Root takes `aria-label`. `min` puts the
  // values out of range.
  'date-field': {
    single: ['autoComplete', 'forceLeadingZeros', 'autoAdvance', 'segmentRole'],
    unrendered: [WEB_NO_FIELD],
  },
  // As DateField; `hourCycle` 24 drops the day period, `granularity` adds the seconds.
  'time-field': {
    single: ['forceLeadingZeros', 'autoAdvance', 'segmentRole'],
    unrendered: [WEB_NO_FIELD],
  },
  // As TimeField with a duration's segments; `max` bounds the first.
  'duration-field': {
    single: ['largestUnit', 'granularity', 'unitDisplay', 'autoAdvance', 'segmentRole'],
    unrendered: [WEB_NO_FIELD],
  },
  // As TimeField, with the date's segments first.
  'date-time-field': {
    single: ['granularity', 'forceLeadingZeros', 'autoAdvance', 'segmentRole'],
    unrendered: [WEB_NO_FIELD],
  },
  // As DateField with the month and the year; `autoComplete` names a card's expiry.
  'month-field': {
    single: ['forceLeadingZeros', 'autoAdvance', 'segmentRole'],
    unrendered: [WEB_NO_FIELD],
  },
  // As MonthField with the year alone.
  'year-field': {
    single: ['forceLeadingZeros', 'autoAdvance', 'segmentRole'],
    unrendered: [WEB_NO_FIELD],
  },
  // Previous and Next, the Heading, the ViewTrigger and the day, month and year grids (only the
  // view shown renders); `field` renders them in a Field with a label and a description, else the
  // Root takes `aria-label`. `today` is fixed, `multiple` puts the value in an array, and
  // `defaultView` shows the month or the year grid.
  calendar: {
    single: ['disallowEmptySelection', 'pageBehavior', 'fixedWeeks'],
    unrendered: [WEB_NO_FIELD],
  },
  // As Calendar with a range; `visibleMonths` 2 renders two grids and their hidden outside days.
  'range-calendar': {
    skip: { ...unsampled(['view']), multiple: RANGE_MULTIPLE },
    single: ['disallowEmptySelection', 'pageBehavior'],
    unrendered: [WEB_NO_FIELD],
  },
  // The month and the year grids; `defaultView` shows the year grid.
  'month-calendar': {
    single: ['disallowEmptySelection'],
    unrendered: [WEB_NO_FIELD],
  },
  // As MonthCalendar with a range; `visibleYears` 2 renders two years.
  'month-range-calendar': {
    skip: {
      ...unsampled(['view']),
      multiple: RANGE_MULTIPLE,
    },
    single: ['disallowEmptySelection'],
    unrendered: [WEB_NO_FIELD],
  },
  // The year grid; `yearsPerPage` 8 makes a page of two rows of four.
  'year-calendar': {
    skip: {
      ...unsampled(['view']),
    },
    single: ['disallowEmptySelection'],
    unrendered: [WEB_NO_FIELD],
  },
  // As YearCalendar with a range.
  'year-range-calendar': {
    skip: {
      ...unsampled(['view']),
      multiple: RANGE_MULTIPLE,
    },
    single: ['disallowEmptySelection'],
    unrendered: [WEB_NO_FIELD],
  },
  // The Control (Input, Clear, Trigger), two Presets and the closed popup with the Calendar and a
  // Close; `inline` renders the Calendar and the Presets outside the popup too, `field` renders it
  // in a Field with a label and a description, else the Control takes `aria-label`.
  'date-picker': {
    skip: { ...unsampled(['view']) },
    single: [
      'closeOnSelect',
      'pageBehavior',
      'fixedWeeks',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // As DatePicker with the start and end Inputs around a Separator.
  'date-range-picker': {
    skip: { ...unsampled(['view']) },
    single: [
      'closeOnSelect',
      'pageBehavior',
      'fixedWeeks',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // As DatePicker with the month and year grids.
  'month-picker': {
    skip: { ...unsampled(['view']) },
    single: [
      'closeOnSelect',
      'pageBehavior',
      'fixedWeeks',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // As DateRangePicker with the month and year grids.
  'month-range-picker': {
    skip: { ...unsampled(['view']) },
    single: [
      'closeOnSelect',
      'pageBehavior',
      'fixedWeeks',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // As DatePicker with the year grid alone.
  'year-picker': {
    skip: { ...unsampled(['view']) },
    single: [
      'closeOnSelect',
      'pageBehavior',
      'fixedWeeks',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // As DateRangePicker with the year grid alone.
  'year-range-picker': {
    skip: { ...unsampled(['view']) },
    single: [
      'closeOnSelect',
      'pageBehavior',
      'fixedWeeks',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // Previous and Next, the Heading and the Grid with its week number column, one Row per week;
  // `field` renders it in a Field with a label and a description, else the Root takes
  // `aria-label`. `weekRule` 'iso' starts the weeks on Monday.
  'week-calendar': {
    single: ['disallowEmptySelection'],
    unrendered: [WEB_NO_FIELD],
  },
  // The Trigger with its Value and the closed popup with the Calendar and a Close; `inline` renders
  // the Calendar outside the popup too, `field` renders it in a Field with a label and a
  // description, else the Trigger takes `aria-label`.
  'week-picker': {
    single: ['closeOnSelect', 'fixedWeeks'],
    unrendered: [WEB_NO_FIELD],
  },
  // The Control (Input, Clear, Trigger) and the closed popup with the List, the Columns, a Preset
  // and a Close; as DatePicker with the times in place of the Calendar.
  'time-picker': {
    single: ['closeOnSelect', 'forceLeadingZeros', 'autoAdvance', 'segmentRole', 'granularity'],
    unrendered: [WEB_NO_FIELD],
  },
  // As TimePicker with the start and end Inputs around a Separator.
  'time-range-picker': {
    single: [
      'closeOnSelect',
      'forceLeadingZeros',
      'autoAdvance',
      'segmentRole',
      'granularity',
      'overnight',
    ],
    unrendered: [WEB_NO_FIELD],
  },
  // A Spotlight: a Trigger and, in the portal, the Backdrop, the Popup with a Title, a labelled
  // Input, the Empty and the Status, a List of `a`, `b` and `c` (the `items` prop) and a Close;
  // `itemDisabled` disables `b`. The portal is client-only, so the server markup is the Trigger's,
  // which carries `aria-keyshortcuts` only after hydration; `inPlace` writes them without the
  // portal (decision 91).
  spotlight: {
    single: ['disablePointerDismissal', 'highlightItemOnHover', 'loopFocus', 'virtualized'],
  },
}

export const stateSpaces: Record<string, StateSpace> = Object.fromEntries(
  Object.entries(residues).map(([id, residue]) => [id, deriveSpace(id, residue)]),
)

const given = (alternative: Alternative) =>
  Object.values(alternative.props).some((value) => value !== undefined)

const join = (name: string, next: string) => (name ? `${name} ${next}` : next)

export function enumerateStates(space: StateSpace): State[] {
  let states: State[] = [{ name: '', props: { ...space.fixed } }]
  for (const group of space.groups) {
    states = states.flatMap((state) =>
      group.map((alternative) => ({
        name: join(state.name, alternative.name),
        props: { ...state.props, ...alternative.props },
      })),
    )
  }
  const [first, ...rest] = space.groups
  const base = rest.map((group) => group[0])
  for (const group of space.single ?? []) {
    for (const alternative of group.filter(given)) {
      for (const lead of first ?? [{ name: '', props: {} }]) {
        const parts = [lead, ...base, alternative]
        states.push({
          name: parts.reduce((name, part) => join(name, part.name), ''),
          props: Object.assign({ ...space.fixed }, ...parts.map((part) => part.props)),
        })
      }
    }
  }
  return states.map((state) => (state.name ? state : { ...state, name: 'default' }))
}

knownDivergences['announcement-banner'] = [
  {
    framework: 'vue',
    attribute: 'data-allow-mismatch',
    states: (state) => state.props.storage !== 'cookie',
    reason:
      "Vue's own hydration hint, which no other renderer has an attribute for: the prehydration script writes `hidden` on the Region and the Items, which Vue would report as an attribute mismatch",
  },
  {
    framework: 'web',
    extra: 'button',
    attribute: 'hidden',
    alone: true,
    states: (state) =>
      Boolean((state.props.items as { dismissible?: boolean }[] | undefined)?.[0]?.dismissible === false),
    reason:
      "an absent web part keeps its element, `hidden` (the README's known differences), where the five render no Close for a message that is not dismissible",
  },
]
