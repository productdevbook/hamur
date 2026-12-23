# @hamur/ui-solid

Solid 2 adapter of the framework-agnostic `@hamur/ui-core` and `@hamur/ui-dom`. Function components in `.tsx` files. Solid 2 only (pinned to `solid-js` and `@solidjs/web` 2.0.5); Solid 1.x is not supported. Switch is ported (BN-199) with the adapter internals (`src/internals`); the smoke tests answered the open questions of the design ([`docs/design/02-adapters.md`](../../docs/design/02-adapters.md), "As built (BN-195)" and "(BN-199)"). Field, Fieldset and Form (BN-200, BN-475), Separator, Button, Input, Toggle, Avatar, Progress, Meter, Collapsible, Checkbox, CheckboxGroup, DirectionProvider, CSPProvider, `useRender` and `useMediaQuery` (BN-210 to BN-221) are ported.

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

## Install

```sh
npm install @hamur/ui-solid solid-js@2.0.5 @solidjs/web@2.0.5
```

It needs `solid-js` and `@solidjs/web` at the same release, Node 22.12 or later, and a Solid compiler in the app (`@solidjs/vite-plugin` 3.0.0-next.56 with Vite 8 or 9).

The package ships its sources with the JSX preserved under the `solid` export condition, so the app's Solid compiler builds them for the client, the server or hydration.

### Build

`bun run build` (tsdown, `tsdown.config.ts`, then `scripts/ui/release/finalize.ts`) writes `dist/`, the directory that gets packed. Three unbundled builds of `src/`, one output module per source module:

| Folder          | Conditions                    | What                                                                                                 |
| --------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `dist/source/`  | `solid`                       | TypeScript stripped, JSX preserved (`.jsx` for modules with JSX); the app's Solid compiler builds it |
| `dist/browser/` | `browser`, `default`; `types` | compiled with `@solidjs/babel-plugin` to hydratable DOM code, plus the `.d.ts` files                 |
| `dist/server/`  | `node`, `worker`, `deno`      | compiled to SSR code                                                                                 |

Each subpath (`./switch`, `./menu`, …) maps to `<folder>/<component>/index.js`. The condition order is `@solidjs/web`'s, so a resolver picks the same build of this package as of the runtime. `solid-js` and `@solidjs/web` are peers only; `@hamur/ui-utils` is vendored into `dist/vendor/utils/`. The build fails when a compiled module imports a name the matching runtime build (`browser` or `node`) does not export.

Checks: `bun scripts/ui/pack-check.ts --frameworks solid --parts all` (every subpath in a fresh Vite app with `@solidjs/vite-plugin`, plus `./switch` from the `browser` build without the plugin and rendered in Node with `renderToString`); `bun scripts/ui/perf/index.ts size` (every subpath's client build in the size budget).

## Usage

```tsx
import { Switch } from '@hamur/ui-solid/switch'

export function Example() {
  return (
    <Switch.Root class="switch" onCheckedChange={(checked, details) => {}}>
      <Switch.Thumb class="thumb" />
    </Switch.Root>
  )
}
```

Part names match upstream (`Switch.Root`, `Field.Control`, `Fieldset.Legend`). Each part folder exports `index.ts` (`import { Switch } from '.../switch'`) and `index.parts.ts` (`import * as Switch from '.../switch/index.parts'`).

Parts never destructure `props` and read them in JSX, a memo or an effect, as Solid 2 requires. Test setup: `packages/ui-solid/test/setup.ts` fails a test that logs a Solid dev diagnostic. The reactivity findings (`EFFECT_WRITES_OWN_SOURCE`, `EFFECT_RELAY_TEAR`) need Solid's attribution engine; a test turns it on with `enableReactivityDiagnostics()` from `test/diagnostics.ts` (Tabs, Checkbox.Indicator, NavigationMenu, Popover, Tooltip and Avatar do), and `SOLID_REACTIVITY_DIAGNOSTICS=1` runs the whole jsdom suite with it on and prints each finding. A value that follows from what an effect reads is derived in a memo, not written back by the effect. `test/prod` runs against the production builds of Solid (`SOLID_PROD=1 bunx vitest run --project solid packages/ui-solid/test/prod`): `@solidjs/signals` renames the private fields of an owner there, so a part with `render` gets its children's context from the call site's owner by `carryContext` (`internals/release.ts`), not by a field name (BN-724). The popup store tracks each state property separately; an effect that writes the store state it reads passes `settled` to `createEffectOn` so that it does not run again for its own write.

## Beyond upstream

`unstable-tanstack-table` is not an upstream module: it binds TanStack Table v9 to Solid 2 for the
styled layer's Data Table item (`packages/ui`, BN-325), since `@tanstack/solid-table` 9.3.1 is
written for Solid 1 and does not load on Solid 2 (it imports `solid-js/web`, `createComputed`,
`mergeProps`, `batch` and `observable`). `createTable(constructTable, options)` takes table-core's
own `constructTable`, so the module is typed structurally and the package does not depend on
TanStack. `tableReactivity()` is table-core's `coreReactivityFeature` on Solid signals (a state
slice is a signal, a derived slice a memo, both owned by the component); `createTable` passes it
in the features and puts a merged view of `options` back on the table, so `data`, `columns` or a
controlled `state` given as getters are followed. `FlexRender` and `flexRender` render a column's
`header`, `cell` or `footer` template with its context (a function is created as a component). Its
tests are `test/unstable-tanstack-table.test.tsx` here and, with the real table-core,
`packages/ui/test/solid/data-table.test.tsx`.

`unstable-carousel-controls` is not an upstream module either: it re-exports `carouselControls`
from `@hamur/ui-dom/carousel-controls`, the Embla plugin the styled layer's Carousel item uses
(BN-326), as `@hamur/ui-react/unstable-carousel-controls` does.

`unstable_useHasFieldRoot()` (`field`) is not upstream either: it says whether a `Field.Root` is
above, so the styled layer's `FieldDescription` can be a plain `<p>` outside a Field, where Base
UI's part throws. React, Vue, Svelte and Angular export the same function.

## Color Mode

Color Mode is the light, dark or system choice of the document. It is state, not a component: a store
the app creates once, a script for `<head>` and, for a server, two helpers. The choice is written on
`<html>` (`data-color-mode`, `data-color-mode-preference`, `darkClass`, `style.colorScheme`).

```ts
// color-mode.ts
import { createColorMode } from '@hamur/ui-solid/color-mode'

export const colorMode = createColorMode()
```

`getColorModePrehydrationScript(colorMode.options)` is the text of a classic `<script>` for
`<head>`, which the app writes with its CSP nonce, after any `theme-color` meta; the app also writes
`<meta name="color-scheme" content="light dark">` once. With `storage: 'cookie'` a server reads the
choice with `readColorModeCookie` and writes it with `getColorModeRootAttributes`.

```tsx
// preference, mode, systemMode and forced are accessors.
const { preference, mode, setPreference } = useColorMode(colorMode, { serverPreference })
```

`serverPreference` is the choice the server read; pass the same value on the server and for the first
client render, which both show it before the store's state.

The control is one of the library's own parts: a Menu with a `RadioGroup` (`closeOnClick` on each
item), a SegmentGroup, or a Toggle for two states (`pressed` while `mode` is `'dark'`, with a label
that does not change).

## Server rendering

Every part renders with `@solidjs/web`'s `renderToString` and hydrates with `hydrate` (BN-247); ids come from `createUniqueId`, so the server and the hydration give the same ones. Compile the app with `hydratable: true` and put `generateHydrationScript()` in the page. Importing any module of the package in Node, without a DOM, throws nothing.

- A part creates the same reactive primitives on the server and on the client: hydration keys come from the owner tree, so a primitive skipped on the server shifts every key after it. Server-only branches go in the apply of an effect or in a plain condition, never around a primitive.
- What the server cannot know waits for hydration, as upstream: a popup root attaches to its `handle` after hydration, and a detached trigger reads the handle's server store until then; a formatted value uses `en-US` until hydrated.
- Hydration adopts the server's markup and does not write the first values, so a value that changes during hydration (a ref's store update) is written after it settles. `Combobox.Input` registers itself once the hydration settles, so the trigger first renders what the server rendered.
- An uncontrolled `defaultValue` that the client writes as the `defaultValue` property (`prop:defaultValue`) is rendered as the `value` attribute on the server.
- Tests: `test/ssr/server-rendering.test.tsx` renders a composition of every part (`test/ssr/compositions.tsx`), closed and open, on the server and hydrates it, checking that hydration changes no server node, warns nothing, and settles to the page a client-only render settles to. It and the neutral layer's `renderToString`/`hydrate` path run in `neutral-solid`, which loads a server copy of the package and of Solid next to the client one (`test/ssr/serverGraph.mts`). `test/smoke/imports.node.test.ts` imports every module in Node.

## Generic renderer

`src/internals/primitive.tsx` renders any primitive of `@hamur/ui-core` (M13, 02 · Generic
renderers): `createParts(primitive, tags)` gives `Root` and one part per tagged slot,
`usePrimitive(primitive, options)` makes a root's instance (`options` is a function of the root's
props) and `usePart(instance, slot, props, tag)` renders a part written by hand. A part takes
`render` (`(props, state) => JSX.Element`, spreading `props`, `ref` included, on its element),
followed when it changes at runtime (a part with a `render` key is made again; BN-562, `as-built/562.md`),
`class` and `style` as values or functions of the slot's state (`className(state)` too), an author's prop of the same name as a slot attribute over the slot's (`aria-describedby` joins both), and a slot's own props (a keyed
slot's `key`) by name. A slot's event is matched by the handler's name without regard to case (`onKeyDown` for `keydown`, and `onDblClick` or React's `onDoubleClick` for `dblclick`, `isHandlerOf` in `internals/props.ts`). A part's `watchProps` listeners run once after the DOM is patched for each evaluation of its state, including the one its own bind causes (a controller that measures its element in `bind`). `withLiveProps` (`internals/withProps.ts`) is `withProps` over a proxy, for a part that adds props to the app's and must see the keys a spread gains later. A handler is a function or Solid's `[handler, data]` (called as `handler(data, event)`, also for the slot's events, in the same order and with the same `preventBaseUIHandler()` handling); capture-phase handlers (`onClickCapture`) and the pointer and touch handlers of a disabled element are bound natively; a pressable part whose state is `disabled` calls none of the `onClick`, `onKeyDown`, `onKeyUp`, `onMouseDown` and `onPointerDown` handlers (`DISABLED_PRESS_TYPES`), as upstream's `useButton` did. Ids and references are in the server's HTML for parts rendered before the
one that names them. Switch is the first component on it (BN-440): `createParts(switchPrimitive,
switchTags, formControl)`, where `src/internals/primitive-form.tsx` holds the Field and hidden input
side (`setField`, the `fieldLabel` and `fieldDescription` ids, focus, blur and validation, the
hidden inputs after the root); Separator (BN-465) is `createParts(separatorPrimitive,
separatorTags).Root` and `test/separator.test.tsx` its idioms; Button (BN-466) is `createParts(buttonPrimitive,
buttonTags).Root` (`test/button.test.tsx`), and `usePart` gives a part rendered as its default
`<button>`, with no `render`, `type="button"` unless props set one; a part's `ref` is a callback, a
`{ current }` object or an array of them; Input (BN-467) is `createParts(inputPrimitive, inputTags,
formControl).Root` (`test/input.test.tsx`): for a `nativeValue` control `formControl` makes dom's
`NativeControl` (the `input`, Enter and blur steps, `restore` of a controlled value the author did not
take), registers the element's value with the Field, and passes the live `value` of the root's options
to the part, and `usePart` writes a `value` the root leaves unset as `prop:defaultValue` (the client
only), so an edit outlives a changed `defaultValue`; Toggle (BN-468) is `createParts(togglePrimitive,
toggleTags, toggleParent).Root` (`test/toggle.test.tsx`), `src/toggle/toggleParent.ts` linking the enclosing
ToggleGroup's instance (`setGroup`), whose roving focus the toggle joins (a ToggleGroup in a Toolbar hands its toggles the Toolbar's engine, BN-484); Collapsible (BN-471) is parts only: Root is `createParts(collapsiblePrimitive, collapsibleTags).Root`, Trigger is its part, and Panel is `usePart` over the `panel` slot with `getCollapsiblePanelAnimationOverride` after the author's `style` (`test/collapsible.test.tsx`); Tree.Group keeps a copy of the old Collapsible logic in `src/tree/collapsible/`; Progress and Meter (BN-470) are parts only too: Root is `createParts(...).Root` over `withRangePresentation(props)` (the hidden `x`), Track, Indicator and Label are the generic parts, and Value is `usePart` over the `value` slot with its children from `getProgressValueChildren`/`getMeterValueChildren` (the group Items keep copies of the old Label and Value in `ItemParts` files; `test/progress.test.tsx`, `test/meter.test.tsx`); Slider (BN-477) is parts only: Root is `createParts(sliderPrimitive, sliderTags, formControl, extra).Root`, where `extra` (the fourth argument, called in the root's body) gives the `renderer` option `{ flushSync, rtl }` (from `useDirection()`), Control, Track and Indicator are the generic parts, Label drops an author `id`, Value is `usePart` over `getSliderValueText`, and Thumb is `usePart` over `thumb` with a keyed `input` slot (rendered through `render`, because an uncontrolled slider's `value` would otherwise reach a range input as its default value) and the pre-hydration script; `formControl` honours `idOnRoot`, `focusParts`, `filled: false` and `setField(field, scope)` (`test/slider.test.tsx`); Avatar (BN-469) is parts only: `AvatarRoot` is `createParts(avatarPrimitive, { root }).Root`
and `AvatarImage` and `AvatarFallback` are `usePart` over the `avatar` capability's slots, each calling the
primitive's api (`mountImage()`, `image()`, `fallback()`) from an effect over its props
(`test/avatar.test.tsx`); a function `children` of any part is called with the part's state. Its tests are `test/primitive.jsdom.test.tsx`,
`test/primitive-ssr.jsdom.test.ts` and the renderer conformance suite of
`tests/ui/src/primitive/` (`test/primitive-conformance.jsdom.test.ts`), on the
kernel's graph.

Popover is the second (BN-442): `src/internals/primitive-popup.tsx` implements the `popup`
capability once for every popup primitive (`popupParts(primitive, tags, name)`), and
`src/popover/` is one-line wrappers over `popoverPrimitive` from `@hamur/ui-dom/popover`. `popupParts` takes the primitive that provides the root (Drawer) and a root capability (Select's Field side) after the component name. A popup whose tags have a `positioner` goes through `anchoredPopupParts` of `src/internals/primitive-popup-anchored.tsx`, which holds the Positioner and the anchored Viewport, so a Dialog's bundle carries neither.
`usePart` takes an instance accessor (a detached trigger follows its handle's instance without its
element being made again), commits a press of a popup's parts when its handlers end, runs a popup's
`keydown` on the window (`internals/keydownDeferral.ts`), after the delegated handlers of its content (which may stop it; a
listener on the document ran before them), writes `style` as an
object so Solid leaves the properties the runtime sets on the element, and keeps one id
registration per handle. `src/popover/context.ts` is the adapter Date Picker, Cascader, Color
Picker, Tree Select and Week Picker read (`use('open')`, `select`, `setOpen`, `context`). Its tests
are `test/popover.test.tsx` (the id references and the asleep count included).

Tooltip and PreviewCard (BN-479) are the same: `src/tooltip/` and `src/preview-card/` are one-line wrappers over `tooltipPrimitive` and `previewCardPrimitive` (types and JSDoc kept for the docs check), and their stores, handles, contexts and `*Interactions` are deleted. A primitive whose `popup` capability has `tree: false` (Tooltip) owns no floating tree and adds no positioner node. `Tooltip.Provider` is `createParts(tooltipProviderPrimitive, tooltipProviderTags).Root`; `Tooltip.Trigger` passes the nearest provider's instance as `provider`. `actionsRef` is set by the runtime. Their tests are `test/tooltip.test.tsx`, `test/tooltip-idioms.test.tsx`, `test/preview-card.test.tsx` and `test/preview-card-idioms.test.tsx` (the asleep counts included).

Dialog and AlertDialog (BN-480) are the same: `src/dialog/` is one-line parts over `dialogPrimitive`, and `AlertDialog.Root` is `popupParts(alertDialogPrimitive, dialogTags, 'Dialog').Root` with Dialog's other parts. The roots of the family (`nest: 'dialog'`) share one context (`instanceContext` is keyed by the capability's `nest`) and the Root gives the renderer the enclosing one as `parent`. A Trigger given a handle registers its element with it (`useTriggerInstance`, `internals/popups/popupParts.ts`). `src/dialog/context.ts` keeps the public state types and the adapter Floating Panel reads (`useDialogRootContext().use('open')`). The idiom tests are `test/dialog-idioms.test.tsx` (the asleep counts included).

Drawer (BN-482) is the same: `src/drawer/` is the parts over `drawerPrimitive` and `drawerProviderPrimitive` (`popupParts(drawerPrimitive, drawerTags, 'Drawer', drawerProviderPrimitive)`; Provider is `createParts(...).Root`, Indent and IndentBackground are `usePart` over the nearest provider, a detached instance outside one) with the public types and JSDoc kept for the docs check. `src/drawer/dialog/`, the snap point and swipe code, the provider's reporter and the visual state store are deleted: they are dom's runtime now. A Drawer, a Dialog and an AlertDialog share one context (`nest: 'dialog'`), so each counts the others nested in it in `data-nested-dialog-open` and the viewport's `nestedDialogOpen`. `Drawer.SwipeArea`'s key is its `id` or one made when it mounts. A swipe area is never the implicit active trigger (a drawer opened by `defaultOpen` with a swipe area ahead of its trigger keeps the trigger). `Drawer.Popup` stops the composite keys on the element, because the runtime's `keydown` runs after the delegated handlers. The idiom tests are `test/drawer-idioms.test.tsx` (the nesting with Dialog and the asleep count included).

Toast (BN-481) is the same over `toastPrimitive` (`dom/toast`): `src/toast/` is the parts (`usePart` on the provider's instance) with the public types, JSDoc and data attribute files kept for the docs check; the old store, controller wiring, contexts and positioning glue are deleted. `Toast.Provider` is `createParts(toastPrimitive, {}, undefined, extra).Root` (`extra` gives the `renderer` option `{ flushSync }`) with a `Commit` child before the children that calls `runtime.commit({ timeout, limit, toastManager })` from `watchPre`, so a descendant's effect adds toasts under the committed `limit`. Root and Positioner give their children the toast and the provider (`scopedPart`, `context.ts`); each per-toast part is keyed by the toast's id. Title, Description and Action render only with content (resolved children, a `render` function, or the toast's own `title`, `description` or `actionProps.children`). Portal is `usePortalPart` (Popover's Portal body, exported from `primitive-popup.tsx`) over the provider's instance, a detached one outside a provider. The viewport's `start` and `end` focus guards are made as DOM (the toast list would move when they are JSX). `useToastManager` is `toastManagerOf(instance)` with `toasts` following the list. The idiom tests are `test/toast-idioms.test.tsx` and `test/toast.test.tsx`.

`src/popconfirm/` is the same one-line wrappers over `popconfirmPrimitive` (`popupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')`): ten parts, `createHandle`/`Handle`, no Viewport, Backdrop or Close. `onConfirm` is a prop of the root like any value option; `Popconfirm.Trigger` drops `openOnHover`, `delay` and `closeDelay` with `omit`. Its tests are the neutral layer's (`NEUTRAL_COMPONENTS=popconfirm`) and the SSR composition.

`src/truncated-text/` is Truncated Text (new, not in upstream) over `truncatedTextPrimitive`: the Text passes its string child as `text` and the nearest `Tooltip.Provider`, and renders the two runs of `truncate="middle"`; a Popup without children shows the whole string.

`src/spotlight/` is Spotlight (new, not in upstream; decision 88, BN-541, `docs/design/log/as-built/541-solid.md`) on two instances. The Root, Trigger, Portal, Backdrop, Viewport, Popup, Title, Description and Close are `popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')`; the Popup wraps its children in the command instance's Root, `popupParts(spotlightCommandPrimitive, spotlightCommandTags, 'Spotlight', undefined, comboboxRoot(autocompleteKind), fieldIdentity).Root`, whose options are `useSelect(instance, createSpotlightCommandOptions(instance))` read through getters, so a change the Root's props make reaches it and nothing else does. Input, List, Group, GroupLabel, Collection, Item, Separator and Empty are Combobox's parts, found on the command instance under the combobox context (Item takes `closeOnClick` as a slot prop); all but Separator first call `useSpotlightCommand`, so one outside the Popup throws Spotlight's error (BN-610); Status is Combobox's with its children rendered only while the state's `settled` is true. No listener, timer, frame or key check in the package: the neutral suite (`NEUTRAL_COMPONENTS=spotlight`) and `test/spotlight-idioms.test.tsx` are its tests, `test/spotlight-leak.jsdom.test.tsx` its memory check.

Menu and ContextMenu (BN-491) are parts over `menuPrimitive` and `contextMenuPrimitive` (`dom/menu`): `src/menu/MenuRoot.tsx` has `parts = popupParts(menuPrimitive, menuTags, 'Menu')` and `renderMenuRoot`, which every root (Menu, SubmenuRoot, ContextMenu) renders through. It gives the Root the `renderer` option `{ parent, enclosing }` (the menu a submenu is nested in, or the Menubar link with the floating tree and its node; `enclosing` is the menu whose popup renders an independent `Menu.Root`, which receives that root's `focusin` because a portal's events follow the DOM here, not the component tree, so the enclosing popup's initial focus does not take focus the user already moved into the independent popup (BN-718); `popupParts`' Root merges a `renderer` prop into the renderer) and the `filter` option of the `Menu.FilterProvider` directly above it, then resets the submenu, group and filter contexts for its children. Menu, ContextMenu and submenus share one instance context (`nest: 'menu'`). Every item, group, indicator and group label is keyed (`key` for the slots that have one, `partKey` for the others); `src/menu/parts.tsx` holds `useMenuItemPart`, `useMenuIndicatorPart` (`useMountTransition` over the keyed `checked` state) and `useMenuGroupPart`. `Menu.Trigger` passes `keyboardEventRelay` (so the dom trigger writes no `tabindex`) whenever it sits in a composite root (Toolbar, Menubar), and a Menubar's trigger is also a `useCompositeItem` with `role="menuitem"` and the `menubar` link. The Menubar's context reaches the runtime through `menubarContext` (an untracked read of its getters, which the runtime reads from effect callbacks). A popup part's `focusout`/`blur` with no `relatedTarget` runs one microtask later and is dropped when the element is gone, because a browser blurs a focused item as its portal removes it, before the part's owner has unbound it. An item the query hides before it ever bound reads its text from `label` only (the old code did too; React also reads the children's text). Its tests are `test/menu-idioms.test.tsx` (ran on the old code first), `test/menu.test.tsx`, `test/context-menu.test.tsx` and `test/menubar.test.tsx`.

Menubar (BN-492) is `createParts(menubarPrimitive, menubarTags, menubarRoot)` (`src/menubar/Menubar.tsx`). The capability writes the direction and the root id (`id` or a generated one), reads the roving group's tab stop into a signal, and provides `MenubarContext` (getters over `useSelect` of the options and `hasSubmenuOpen`; `contentElement` is a signal fed by the root's ref), `MenuInstanceContext` as `null`, the floating tree and node of the instance (`api.tree`, `api.nodeId`) and the composite root and list contexts backed by `rovingCompositeRoot` and `rovingCompositeList`. The triggers are unchanged: `Menu.Trigger` in a Menubar is a `useCompositeItem` registering with that list. The old composite controller, tree store and submenu tracking in the component are gone. Its tests are `test/menubar-idioms.test.tsx` (ran on the old code first) and `test/menubar.test.tsx`.

NavigationMenu (BN-493) is parts over `navigationMenuPrimitive` (`dom/navigation-menu`): `src/navigation-menu/NavigationMenuRoot.tsx` has `parts = popupParts(navigationMenuPrimitive, navigationMenuTags, 'NavigationMenu')`, and the Root wraps `parts.Root` around a `RootElement` that renders the `root` slot (a `nav`, a `div` when the instance state says `nested`), registers the root's floating tree node (`useFloatingParentNodeId()` is the enclosing root's node) and provides it as `FloatingNodeContext`; the node's id goes to the runtime as `renderer.nodeId`. A nested root is one whose instance context has a parent (`nest: 'navigation-menu'`), not one inside any floating element. An item, its trigger, icon and content take the item's `value` (or a generated id) as `key`. `Content` renders only while `contentMounted.has(key)` or `keepMounted`, in place while a kept content has no viewport yet (`viewportSeen()`), else through `Portal` into `viewportTarget()` (a signal fed by `subscribeViewport`). `Viewport` without a positioner renders its children in an inner element and hands it to `setViewportTarget` once the instance is awake (`whenAwake`: a closed menu is asleep and has no api). `List` binds the dismissal's capture handlers natively (`listCapture`) and gives `PopupBubblingContext` the same handlers, so a press in a dialog rendered from a content counts as inside the list. `Positioner` is its own part: the runtime wants the root's node as `nodeId`, not a node of its own. `Popup`, `Portal`, `Backdrop` and `Arrow` (which throws outside a positioner) are `parts.X`. Key deferral (`internals/keydownDeferral.ts`) applies only to a part that handles `keydown` itself: a part without one carried the marker that made the list defer its arrow keys, so they stopped propagating after the ancestors had seen them. Its tests are `test/navigation-menu-idioms.test.tsx` (ran on the old code first, 25 tests) and `test/navigation-menu.test.tsx`.

## Extending a component

`withBehavior(primitive, ...behaviors)` from `@hamur/ui-core` adds behaviors to a built-in
primitive: their options, state, api members, slots and per-slot fragments merge as `uses` does
(01 · The primitive, rules 6 and 14), with the base first, so a behavior's handler on a base slot
runs after the base's own and is skipped by `preventBaseUIHandler()`, and a behavior that writes an
attribute the base writes throws in development. The base primitive is unchanged. `defineBehavior`
types a behavior; its `slots` may be a function of the slot builder.

```ts
import { defineBehavior, withBehavior } from '@hamur/ui-core'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'

const tracked = defineBehavior({
  name: 'tracked',
  state: () => ({ opens: 0 }),
  api: (context) => ({ countOpen: () => context.set('opens', context.state.opens + 1) }),
  slots: (slot) => ({
    trigger: slot({
      attrs: { 'data-tracked': '' },
      press: (part) => {
        if (part.state.open === true) part.api.countOpen()
      },
    }),
    count: slot({ attrs: { 'data-count': (state) => String(state.opens) } }),
  }),
})

export const trackedPopover = withBehavior(popoverPrimitive, tracked)
```

`@hamur/ui-solid/primitive` renders it: `createParts(primitive, tags)` makes its parts as a
built-in component's (a popup primitive gets the popup layer's), and `usePart(primitive, slot,
props, tag)` renders a part written by hand, of the Root around it, typed from the primitive.

```tsx
import { createParts, usePart } from '@hamur/ui-solid/primitive'

const TrackedPopover = createParts(trackedPopover, popoverTags)
const OpenCount = () => usePart(trackedPopover, 'count', {}, 'span')

<TrackedPopover.Root>
  <TrackedPopover.Trigger>Open</TrackedPopover.Trigger>
  <OpenCount />
  <TrackedPopover.Portal>
    <TrackedPopover.Positioner>
      <TrackedPopover.Popup>Content</TrackedPopover.Popup>
    </TrackedPopover.Positioner>
  </TrackedPopover.Portal>
</TrackedPopover.Root>
```

## Decisions

### `render`

`render` is a component or a function `(props, state) => JSX.Element` that spreads `props` on its element:

```tsx
<Switch.Root render={(props, state) => <button {...props} data-on={state.checked} />} />
```

`state` is a live getter object, not a snapshot. React's element form (`render={<button />}`) has no counterpart: Solid JSX creates the node at once and cannot be cloned with more props.

### Refs

`ref` is a normal prop; a part passes `ref={[internalRef, props.ref]}` down. Ref callbacks run before the element is attached and outside any owner, so they only store the element; focus and measurement run in `onSettled` or an effect's apply.

### State and events

Handlers are camelCase (`onClick`) and bound once at mount; a part binds one stable handler that calls the user's handler and then its own logic. Callbacks keep upstream's signatures: `onCheckedChange(checked, details)`, with `details.cancel()` and `details.event`. A part that changes state writes a signal; the DOM follows on the next flush (`flush()` from `solid-js` forces it). Until then a read returns the value before the write, so a signal updated from its own value (a registry several parts add to in one batch, a store that sets two keys) uses the function form of the setter, `set((current) => next)`, never `set(f(untrack(value)))`: the second form keeps only the batch's last write (BN-273, `Menu.Group` under `Menu.FilterProvider`).

An effect can run before other parts' DOM updates of the same flush are applied. A style read or measurement that upstream does in a layout effect, after the commit, runs in a microtask after the effect; read in between, a popup's `data-starting-style` is gone while its `transition: none` is not, and it opens without its enter transition (BN-285, NavigationMenu).

Solid's delegation skips every handler of a `disabled` element, where React skips only its mouse and click handlers. `usePart` binds the pointer and touch handlers of a disabled element natively, except `pointerdown`, which a disabled pressable part does not call at all. A part's own `<button>` is `type="button"` and its own `<img>` has `alt=""` unless props set them (upstream's `renderTag`); a `render` element gets neither.

## Tests

- `solid` (`vitest.config.mts`): the smoke tests in `test/smoke/`.
- Parity: the compare page's `next-solid` column (the same demos as the
  other columns) runs in every scenario of `bun scripts/parity/index.ts`.
- `neutral-solid` (`vitest.neutral.config.mts`): upstream's `.test.tsx` files on this package
  through the neutral layer (`test/neutral/adapter.tsx`), and the layer's own tests
  (`test/neutral/layer.test.tsx`, with the hand-made fixture `test/neutral/fixtures/Pressable.tsx`).
  `test/neutral/divergences.ts` lists the components with no port yet (their files do not run)
  and the named divergences. `NEUTRAL_COMPONENTS=<id> bunx vitest run --project neutral-solid`.
  `filter-dropdown` runs through the shim `test/neutral/shims/filterDropdown.ts`: its three `Menu.*`
  tests run, the eight that render React's helper are `reactFilterEngine` titles (BN-618).

For the layer to run a port's upstream files, the port must:

1. Export upstream's names from `src/<id>/index.ts` (`export * as Switch from './index.parts'`):
   `@base-ui/react/<id>` resolves to that file once it exists. The layer recognises a Solid
   component by that module's exports, one level deep (`Switch`, `Switch.Root`); any other
   function in a test is a test's function component, hosted with the neutral hooks runtime.
2. Take the props the layer passes: `class` (a string `className`), `className` (a function of
   state), `style` (React's object), camelCase handlers, `ref` as a callback (ref objects are
   converted), `render` as a function `(props, state)` (an element `render` becomes one that
   merges its props), and a function `children` called with the state.
3. Remove `<id>` from `unported` in `test/neutral/divergences.ts`. In
   `scripts/ui/lib/neutral-components.ts`, add the ID to `common` if all five adapters
   support it, or to the `solid` entry if only Solid supports it.

## Internals

`src/internals` is what every part uses (API in 02-adapters, "As built (BN-199)"): `toSolidProps` (neutral props to Solid), `Element` (the part element: a fixed HTML tag without `render` is created directly with one render effect that computes and assigns its attributes; otherwise `dynamic` over `render ?? tag`, without a computation when both are literals or `render` is absent from props whose keys are fixed (`isStatic`); `mergeProps` of state attributes, own props and consumer attributes, `className`/`style` of state, function child, refs), `createState`, `createReactiveHost` (core's `ReactiveHost`: `ownedWrite` signals, a microtask, `onCleanup`) and `createControllable` (every controlled pair, from core's `createControllableState` over that host, with upstream's component and state names for the warnings; the value is a memo; a popup store's `openProp` and `triggerIdProp` are fed by `syncControlledStoreProps`, which calls dom's `syncControlledProp`, upstream's `useControlledProp`), `applyRefs`/`composeRefs`, `useBaseUiId`, `useStore` (core store bridge), `createPartContext`, and `field.ts` (the Form, Labelable and Field contexts a control reads, with the defaults of a control outside a Field).
Canary (`scripts/ui/canary.ts`): `bun scripts/ui/canary.ts solid smoke` fails the smoke tests through
`test/setup.ts`, `bun scripts/ui/canary.ts solid layer --neutral` the layer's tests through the
adapter's `mount`. A port needs no entry there: `bun scripts/ui/canary.ts solid <id>` (and
`--neutral`) puts the throw in the root part's function in `src/<id>/` (`function SwitchRoot` or
`const SwitchRoot = (...) =>`), or at the top of `src/<id>/index.ts`. Own tests it runs:
`test/<id>.*.test.ts(x)` or `test/<Name>*.test.ts(x)` (as for Vue and Svelte), and `test/<id>/`.

## Known differences

- `render` is a component or a function `(props, state)`; React's element form (`render={<span />}`) has no counterpart.
- `className` takes a string as `class` and a function of state as `className`; `style` takes an object, text or a function of state.
- The `ref` of a part is called with the element when it is created and not with `null` on unmount (Solid has no such call). A part that hands its element to the root's store or context releases it in its own cleanup, so a closed popup is not kept by the root (#271).
- Field, Fieldset and Form (BN-200, parts only since BN-475): `Field.Root` is `createParts(fieldPrimitive, fieldTags, fieldRoot, extra)` where `extra` gives the instance its `form` (the Form context's `snapshot`), the enclosing Fieldset's `disabled` and its `labelable` (the stable Labelable object `createLabelable()` made in the root's body, which the root provides to its subtree); Label, Description, Error and Item are `usePart` over their slots with the `scope` (a memo of the Labelable object, `scopeOf`), a `key` and the id as slot props, and the Error's children are `api.errorMessage` unless the author gives some; `Field.Validity` is `useSelect(api.validity)`; `Field.Control` is `Input`. The Field, Fieldset and Form contexts are stable objects of getters over `useSelect(instance, api.context)` (`createLive`, `createFieldContext`): the functions, the `...Ref` members and `validation` are constants (a control reads them in its body, where a reactive read warns), and only `validation.getValidationProps` follows the context. The Form's `commit` (focus on the first invalid field after a submit) is called from an effect of its errors, because the root's state is one constant object and its commits do not reach `watchProps`. `createLabelable` and `useTransitionStatus` live in `src/internals` (`labelable.ts`, `transition.ts`), not in `field/`: other components use them. `test/field-idioms.test.tsx` is the idiom audit. `Field.Control` is Input, so an uncontrolled `defaultValue` is written as the `defaultValue` property (`prop:defaultValue`), because Solid re-applies a `value` write on every spread run and would wipe what the user typed; a controlled `value` is a `value` write, and a rejected edit is written back after the handler. `Field.Validity` and `Field.Error` take a function child or the message as children; `autoFocus` focuses after mount (the server markup carries no `autofocus` yet). Server rendering of Field and Fieldset is not exercised until the neutral layer has `renderToString`. The upstream tests that need a component with no Solid port, React's `Activity`/`createPortal`/`useFieldRootContext`, and the layer's own limits are named divergences in `test/neutral/divergences.ts` (`dependsOnUnportedComponent`, `reactOnly`, `renderElementProps`, `serverRendering`, `layerInnerHtml`, `warningText`).
- Dialog and AlertDialog (BN-201): a function child of `Dialog.Root` receives `{ get payload }`; write `arg.payload` in the JSX it returns (destructuring reads the payload once and does not update). `Dialog.Portal`'s `container` takes an element, a shadow root, `{ current }` of either, or `null`. The upstream tests that need Popover, Menu, Select, NumberField or ScrollArea (no port yet), React's `Profiler`, `Suspense`/`lazy` or `useDialogRootContext` are named divergences in `test/neutral/divergences.ts` (`dialogUnportedComponents`, `popupReactOnly`, `dialogReactOnly`); the server-rendering tests run since BN-247.
- M2 group (BN-210 to BN-221): `useDirection()` and `useCSPContext()` return accessors (`useDirection()()` is the direction); since BN-472 `DirectionProvider` and `CSPProvider` are the Root of a primitive with no slot (`createParts`), render no element, and the two hooks (`src/internals/direction.ts`, `csp.ts`) read the nearest instance's options through `useSelect` (an unset CSP configuration reads `disableStyleElements: false`); `useMediaQuery(query, options)` returns an accessor and takes values or getters; `useRender(params)` reads its parameters where the element uses them (a getter follows a signal; `props` and `enabled` are read once), takes `children` as a parameter, and a `render` function instead of an element. `Progress.Value`/`Meter.Value` take the function child `(formattedValue, value)`. (Before BN-471 `Collapsible.Panel` applied its inline style a property at a time; Accordion's panel still does.) Upstream tests that count React's calls of `render`, use `React.Activity`, render ScrollArea or Select (CSPProvider), or need `renderToString` are named divergences (`reactRenderCount`, `reactOnly`, `dependsOnUnportedComponent`, `serverRendering`, `layerInnerHtml`, `layerCaptureHandlers`, `avatarReactOnly`); the Avatar, CSPProvider and media query ones have their own tests in `test/`.
- Checkbox and CheckboxGroup (BN-473) are parts only: Root is `createParts(checkboxPrimitive, checkboxTags, checkboxControl).Root`, Indicator its part; `checkboxControl` (in `CheckboxRoot.tsx`) writes the enclosing group's instance and `Field.Item`'s `disabled` with `setParent`, then runs `formControl` with `disabled` from `isCheckboxDisabled`. CheckboxGroup is `createParts(checkboxGroupPrimitive, checkboxGroupTags, groupField).Root`; `groupField` gives dom's `CheckboxGroupFieldLink` the Field, Form and labelable contexts (`write` in the root's body and a render effect, `sync` in an effect). `formControl` gained the `fieldControl` options `grouped`, `ownsControlId` and `registration`. The Indicator's conformance tests (they wrap it in React's `CheckboxRootContext.Provider`), the Enter-key tests that read `event.nativeEvent.submitter` (Solid hands handlers the browser's event) and the `React.Profiler` commit count are named divergences, translated in `test/checkbox.test.tsx` where the Solid API allows (`reactContextProvider`, `reactSyntheticEvent`); the `ReactDOM.createPortal` form-value tests are named divergences (`reactOnly`), translated with Solid's `Portal` in `test/checkbox-group.test.tsx`; `test/checkbox-idioms.test.tsx` is the idiom audit. The group's Field label `for` on the server is the Field's generated id (a known divergence in `ssr-html-states.ts`).
- Radio (BN-225, parts only since BN-474): Root is `createParts(radioPrimitive, radioTags, radioParent).Root`, Indicator its part (`RadioGroup` is parts over `radioGroupPrimitive` since BN-483). The `radioParent` capability writes the enclosing group's values, the Field.Item's `disabled` and the Field's `setTouched` with `setParent` (in the body and from the compute of a render effect, so the part's attributes are written in the same pass, before the effects of the update: the group's validation on change and a SegmentGroup's Indicator read them), passes `disabled` from `fieldControl.disabled`, registers the input with the group when it is created (a parent's effect reads the group's `inputRef` before the input's `bind` runs) and its sync with the group (a canceled or controlled change puts every radio's `checked` back, as the old Radio did), then runs `formControl`; inside a group it adds the composite item's `ref`, `tabIndex` (none while the whole group is disabled), `onFocusIn` and `onMouseMove` after the author's. `formControl` honours `groupBlur` (the radio's blur only ends the focus, the group touches and validates) and does not claim `validation.inputRef`. `test/radio-idioms.test.tsx` is the idiom audit. `Radio.Root` takes its `value` of any type, as upstream. The one upstream test that reads the `aria-label` off a `render` element is a named divergence (`renderElementProps`), as for Switch and Checkbox. The composite parts (`internals/composite.tsx`) provide their context in JSX: wrap the part's element in `<CompositeRoot composite={...}>`.
- RadioGroup (BN-226, parts only since BN-483): Root is `createParts(radioGroupPrimitive, radioGroupTags, groupField).Root`; the `groupField` capability makes one `RadioGroupFieldLink` per instance (`write` in the body and from the compute of a render effect, `sync` from an effect) and writes the direction (`setRtl`); the roving focus, the `inputRef` registry and the Field state are dom's. `test/group-idioms.test.tsx` is the idiom audit of both groups. The two `ReactDOM.createPortal` form-value tests are a named divergence (`reactOnly`), translated with Solid's `Portal` in `test/radio-group.test.tsx`. The group's `inputRef` is the checked radio's input, else the first enabled one, as upstream.
- ToggleGroup (BN-227, parts only since BN-483): Root is `createParts(toggleGroupPrimitive, toggleGroupTags, groupParent).Root`; the `groupParent` capability writes the Toolbar's presence and disabled state (`setToolbar`) and the direction (`setRtl`). The props handed to a grouped `Toggle`'s `render` function are written as attributes, so the roving tab stop is `tabindex`, a number (a named divergence, `renderPropNames`, with its own test).
- NumberField (BN-228, parts only since BN-476): Root is `createParts(numberFieldPrimitive, numberFieldTags, formControl, extra).Root`, where `extra` gives the `renderer` option `{ flushSync }` (Solid's `flush()` after the update, so the scrub cursor renders with it); Group, Increment, Decrement and Input (the `control` slot) are the generic parts. `NumberField.Input` also puts the text back after an `input` or `change` event the primitive rejected, since the `value` attribute did not change and Solid writes it only when it does (a controlled input does it in React). ScrubArea is `usePart` over `scrubArea` and provides `NumberFieldScrubAreaContext` from a `useSelect` of its own flags (each area has its own scrubbing state); `NumberField.ScrubAreaCursor` is `usePart` over `scrubAreaCursor` rendered while the context says so, in place and then moved to the body of its document (Solid's `Portal` mounts later than the scrubbing state applies, and the controller reads the cursor right after). A live text `value` of any input part is written to the element when it differs, and as the `defaultValue` attribute, the base of the step validation of the hidden number input (React writes the attribute too). `test/number-field-idioms.test.tsx` is the idiom audit. Named divergences with their own tests: `numberFieldDivergences`.
- Slider (BN-229): `Slider.Value` takes the function child `(formattedValues, values)`; `Slider.Thumb`'s `onFocus`, `onBlur`, `onKeyDown`, `tabIndex` and `inputRef` belong to the nested range input, not the thumb `div`. The thumb renders on the server with the pre-hydration script and formats with `en-US` until hydrated (upstream's server tests run since BN-247).
- OTPField (BN-230, parts only since BN-478): Root is `createParts(otpFieldPrimitive, { root }, otpFieldControl, extra).Root`, where `otpFieldControl` is `formControl` with the children in a `CompositeList` and `extra` (which receives the root's props) gives the `renderer` option `{ direction, id, labelledBy }`. `OTPField.Input` is `usePart` over `slot` with `key` from `useCompositeListItem({ guess: true })`; its `onFocus`, `onBlur`, `onInput` and `onChange` run the author's handler first, a `preventDefault()` in it skips the slot's own (the events are not cancelable; upstream checked `defaultPrevented`), and after an input event the character is put back when the slot did not accept the text. `OTPField.Separator` is the `Separator` part; it has no data attribute module of its own. `test/otp-field-idioms.test.tsx` is the idiom audit. The portal, keyed-slot and disabled-input upstream tests are named divergences (`otpFieldDivergences`, `reactOnly`), with translations in `test/otp-field.test.tsx`.
- Popover (BN-202): the focus guards next to a trigger are made as DOM (`createFocusGuardElement`) after the trigger registers, not as JSX siblings (Solid's list reconciliation moves the trigger when guards appear on both sides, which drops its focus without `moveBefore`); a popover that is open on mount has them one flush later than upstream. `Popover.Root` and `Popover.Trigger`'s function child / `payload` follow the Dialog rule. Upstream tests that need Menu, Combobox, Toolbar or Tooltip (no port yet) or React's own render (`vitest-browser-react`), and three the layer cannot time (`popoverLayerLimits`), are named divergences; `test/popover.test.tsx` runs the same steps.
- Tooltip (BN-203): `Tooltip.Provider` shares its delay through a delay group; `trackCursorAxis` follows the cursor with a virtual anchor. A hover open is committed before the event handler returns (the popup store flushes Solid twice, for the portal node and its content). Upstream tests that need server rendering (BN-247), Toolbar (no port), the real `ReactDOMClient`, and one nested-trigger case whose cause is open (`tooltipNestedReopen`) are named divergences; `react-dom/client` and `react-dom/server` resolve to a stub so such files load in the browser.
- Toolbar (BN-232, parts only since BN-484): Root is `createParts(toolbarPrimitive, toolbarTags, toolbarRoot).Root`, whose capability writes the direction and provides the Toolbar's context (`{ disabled, orientation }`, which ToggleGroup and Select read), the composite root and list contexts backed by the engine (`rovingCompositeRoot`, `rovingCompositeList`: the Menu triggers and Toggles a Toolbar.Button renders find them). Group, Button, Input, Link and Separator are `usePart` over the Toolbar's slots (`useToolbarItem` gives each item a `createUniqueId` key and its Toolbar.Group's disabled state; `withProps` adds them without a `merge`, which hides the handlers the slot binds). A Toolbar.Button's `render` function gets `disabled: true` while the item is disabled. `Toolbar.Input`'s `defaultValue` is the `value` attribute on the server and `prop:defaultValue` in the browser. `test/toolbar-idioms.test.tsx` is the idiom audit. The upstream part tests that wrap a part in React's `ToolbarRootContext.Provider` and `CompositeRootContext.Provider` stay named divergences (`reactContextProvider`; `test/toolbar.test.tsx` runs the checks in a real toolbar). The two `onClickCapture`-on-`render` tests are `layerCaptureHandlers`, as for Button.
- Tabs (BN-233, parts only since BN-485): Root is `createParts(tabsPrimitive, tabsTags, tabsRoot).Root` (the capability writes the direction); List provides the context a Tab and the Indicator require (with upstream's error) and Tab, Panel, List and Indicator are `usePart` over the Tabs' slots (`useTabsItem` gives a tab or a panel a `createUniqueId` key and its id, the author's winning). The Indicator is rendered with the pre-hydration script after it, with `innerHTML`, while hydrating and a value is selected; its `render` function is called once and reads the live state. `test/tabs-idioms.test.tsx` is the idiom audit. The `React.use` Suspense panel test and the `react-router` `Link` test are named divergences (`reactOnly`).
- Accordion (BN-234, parts only since BN-486): Root is `createParts(accordionPrimitive, accordionTags).Root`, Item is `createParts(accordionItemPrimitive, accordionItemTags).Root` given the Root's instance and `value ?? useBaseUiId()`, and Header, Trigger and Panel are `usePart` on the item's instance (`useAccordionItemInstance`, upstream's `AccordionItemContext is missing` error). `orientation` and `loopFocus` are accepted no-ops. `test/accordion-idioms.test.tsx` is the idiom audit. The Chromium `React.Activity` test is `reactOnly`, as for Collapsible.
- ScrollArea (BN-235, parts only since BN-487): Root is `createParts(scrollAreaPrimitive, scrollAreaTags).Root` with `rootId` and `renderer: { rtl }`, and the `<style>` that hides the native scrollbar before it; Viewport (the class that hides it before the author's) and Scrollbar provide the contexts a Content and a Thumb require. The controllers are dom's: the root leaves on `pointerout` (React derives enter and leave from `pointerover` and `pointerout`), so the two upstream tests that fabricate a `pointerover` or a `composedPath` stay named divergences (`syntheticEventTargets`; `test/scroll-area.test.tsx` drives the native events). `test/scroll-area-idioms.test.tsx` is the idiom audit.
- Listbox (new, not in upstream; parts only since BN-488): Root is `createParts(listboxPrimitive, listboxTags, listboxRoot)`; `listboxRoot` is the Field side (`ListboxFieldLink` written in the body and synced in an effect, the direction, the name check, the hidden inputs after the root and the Virtualizer host around the children). An Item makes its own `key` and provides its `value` to its Indicator, which stays mounted through its exit and takes a `partKey` (a slot without a `key` prop of its own, as React's). TransferList's List is its own instance of `transferListListPrimitive`, which composes the listbox engine, not a `Listbox.Root`. `test/listbox-idioms.test.tsx` is the idiom audit.
- Menu (BN-204): a hover open commits after the event, as upstream's Menu (Popover and Tooltip commit before the handler returns). `Menu.Root`'s function child and `Menu.Trigger`'s `payload` follow the Dialog rule. `Menu.Popup` (and `ContextMenu.Popup`) declares no `initialFocus`, as upstream; the popup reads it internally (BN-255). `Menu.Input`'s text is written by an effect when the DOM differs (the initial text is `prop:defaultValue`), so a consumer's `value` on it is not read. Handlers of events Solid does not delegate (`onMouseEnter`, `onPointerLeave`, `onLoad`, …) are bound natively by the part, except on a `render` element, which binds them through its own spread. Upstream tests that mock React's positioning hooks, read React's stores and contexts (`useMenuRootContext`, `StoreInspector`), count `render` calls, render with `vitest-browser-react`, or need the layer's `fireEvent` to return a boolean are named divergences (`menuReactOnly`, `menuLayerLimits`, `chromiumExclude`); a part that mounts with `autofocus` or `autoFocus` takes focus once it is bound, as React's `autoFocus`; `test/menu.test.tsx` covers drag release, keepMounted, the group and radio parts in their real parents, payloads and filtering.
- NavigationMenu (BN-240): a `keepMounted` content that first renders inline (no viewport yet) is created again when it moves into the viewport, as React's portal does; Svelte moves the element. The upstream tests that spy on React's `useAnchorPositioning`, that depend on React's `fireEvent` leaving a `MutationObserver` callback for later, and that need the layer's `renderToString`, and two Chromium sizing tests that race a one-frame `--popup-width` window are named divergences (`navigationMenuDivergences`).
- Menu (BN-204): a hover open commits after the event, as upstream's Menu (Popover and Tooltip commit before the handler returns). `Menu.Root`'s function child and `Menu.Trigger`'s `payload` follow the Dialog rule. `Menu.Input`'s text is written by an effect when the DOM differs (the initial text is `prop:defaultValue`), so a consumer's `value` on it is not read. Handlers of events Solid does not delegate (`onMouseEnter`, `onPointerLeave`, `onLoad`, …) are bound natively by the part, except on a `render` element, which binds them through its own spread. Upstream tests that mock React's positioning hooks, read React contexts or render counts, render with `vitest-browser-react` or `react-router`, or need ContextMenu, Menubar, Toolbar or ScrollArea (no port yet) are named divergences (`menuReactOnly`, `menuLayerLimits`, `dependsOnUnportedComponent`, `chromiumExclude`); `test/menu.test.tsx` covers drag release, keepMounted, the group and radio parts in their real parents, payloads and filtering.
- NavigationMenu (BN-240): a `keepMounted` content that first renders inline (no viewport yet) is created again when it moves into the viewport, as React's portal does; Svelte moves the element. The upstream tests that spy on React's `useAnchorPositioning`, that depend on React's `fireEvent` leaving a `MutationObserver` callback for later, and two Chromium sizing tests that race a one-frame `--popup-width` window are named divergences (`navigationMenuDivergences`).
- Toast (BN-239): a toast's `title`, `description` and `actionProps.children` are JSX (text or nodes) and `actionProps` are written as on a Solid element (`class`, `onClick`). `useToastManager().toasts` follows the list where it is read (JSX, a memo, an effect); a destructured copy does not. Title, Description and Action render when their resolved children have content; a `render` function is assumed to render content (React asks its element for children). Upstream tests of React's `Activity`, abandoned renders, `ReactDOM.createPortal`, childless `render` elements, and a promise toast whose loading state the awaited `fireEvent` drains (jsdom) are named divergences (`toastDivergences`).
- Drawer (BN-238): `Drawer.Root`'s function child and `Drawer.Trigger`'s `payload` follow the Dialog rule. `Drawer.Popup` applies its inline style a property at a time, so a value written to the popup's `style` directly (a width, a swipe variable) survives the popup's own style changes, as in React. Upstream tests that order a callback between React's layout and passive effects, mock React 17's `useId`, render through `ReactDOM.createPortal` or `vitest-browser-react`, empty an event's `composedPath()`, or read `fireEvent`'s result synchronously are named divergences (`drawerDivergences`); the Combobox one waits for that port (`dependsOnUnportedComponent`). `test/drawer.test.tsx` covers the axis values of `data-base-ui-swipe-ignore`.
- PreviewCard (BN-237): `PreviewCard.Root`'s function child and `PreviewCard.Trigger`'s `payload` follow the Dialog rule. A hover open is committed before the event handler returns, as for Popover and Tooltip. No upstream test needs a divergence.
- ContextMenu and Menubar (BN-205): `ContextMenu.Root` takes `Menu.Root`'s props except the trigger ones and has no function child; its parts are the Menu parts. `useMenubarContext()` (from `menubar`) throws upstream's text outside a `Menubar`, `useMenubarContext(true)` returns `undefined` there. The Menubar tests that render with `vitest-browser-react`, call upstream's internal `useMenubarContext`, or spy on React's positioning hook are named divergences (`menuReactOnly`).
- Combobox (BN-243, parts only since BN-490): Root is `popupParts(comboboxPrimitive, comboboxTags, 'Combobox', undefined, comboboxRoot(comboboxKind)).Root`, which `Combobox.Root` renders with the Field's id and name; `Autocomplete.Root` is the same on `autocompletePrimitive` and `autocompleteKind`, and both share one instance context (`nest: 'combobox'`), so every other part is the Combobox's. The root capability (`comboboxRoot`) writes `ComboboxFieldLink` in the body and syncs it in an effect, renders the hidden inputs and the per-value hidden inputs of a multiple selection after the root and wraps the children in the Virtualizer host over the instance's own registry. The filtering, the highlight, the keys, the chips, the selection and input value paths and the Field are `dom`'s runtime (`docs/design/log/as-built/490-core.md`, `490-solid.md`). `Combobox.Root` takes upstream's props; `filterQuery`, `keepHighlight`, `fillInputOnItemPress` and `submitOnItemClick` are `Autocomplete.Root`'s or internal, as upstream (BN-255). A function child of `Combobox.List` (or `Combobox.Collection`) is a template, called once per item with `(item, index)`: an item keeps its element while the filter moves it (a function without parameters is an accessor of JSX, as for Solid's `children`). An `index` prop that is the index the template received follows the item's current index; an index computed from it does not. A function child of `Combobox.Value` is called with the value; in `multiple` mode it is called once with a live array (reads follow the selection), so render the chips with `<For each={value}>` and the `Combobox.Input` next to them keeps its element and focus. The Input writes its `autoComplete`, `autoCapitalize`, `autoCorrect` and `spellCheck` props as their lowercase attributes, flushes Solid's pending writes before a `change` runs (a blur's `change` otherwise reads the text from before a reset), and writes a typed value the app did not take (a controlled `inputValue` it kept) back after the `input` event. Upstream tests that portal React nodes, render on the server, read `fireEvent`'s return value, fire blurs without awaiting, fabricate `pointerout` for a pointer leave, dispatch from a ref callback before the element is attached, or depend on the timing of a test's own state in `onValueChange`, plus Vitest's browser `toHaveTextContent` and three open Chromium timing cases, are named divergences (`comboboxDivergences`). `test/combobox-idioms.test.tsx` and `test/autocomplete-idioms.test.tsx` are the idiom audit; the 100-closed-instances check is in `test/combobox-asleep.test.tsx`.
- Combobox root context (BN-490): `useComboboxRootContext()` is an adapter over the instance and its runtime's store (`state`, `read(key)` followed by the computation that reads it, `use(key)`, `select`, `subscribe`, `set`, `setOpen`, `clearPositioning`, `context` with `listRef`, `labelsRef`, `valuesRef` and `setIndices`); `useComboboxDerivedItemsContext()` is a getter object (`.value`) of the filtered items. `AriaCombobox`, the class `ComboboxStore` and `useComboboxChipsContext` are gone (decision 108).
- Autocomplete (BN-245, parts only since BN-490): `Autocomplete.Root` is `createComponent(parts.Root, ...)` over `autocompletePrimitive`; `Autocomplete.Value` renders the input's text; `Autocomplete.useFilter` is `dom`'s `getFilter` (upstream's `useCoreFilter`, the plain locale-aware matcher). Upstream tests that render on the server or fabricate `pointerout` are named divergences (`autocompleteDivergences`).
- Popup roots (BN-490): the renderer given to a popup primitive's runtime has `rendering()`, true while the root applies a change of its options, and the root runs the runtime's `commit()` in a microtask after it; a runtime that holds the effects of an option change for that commit (Combobox, Autocomplete) gets the order React's layout effects give it. A popup's portal node is released when its element leaves (Solid calls no ref with `null`), and a part's binding effect keeps nothing after it ran (`releasing` in `internals/primitive.tsx`): a closed popup is no longer reachable from a root that stays mounted.
- Popup and selection defaults (BN-296): Dialog, Alert Dialog, Drawer, Popover, Tooltip, Preview Card, Menu, Context Menu, Menubar, Navigation Menu, Toast, Select and Autocomplete read their documented defaults from core's spec the same way (67 reads of 65 paths). The trigger delays read the spec too (`POPOVER_DEFAULTS.Trigger.delay`, `TOOLTIP_DEFAULTS.Trigger.delay`, `PREVIEW_CARD_DEFAULTS.Trigger.delay` and `closeDelay`, `NAVIGATION_MENU_DEFAULTS.Root.delay` and `closeDelay`), so the parts no longer import `dom`'s delay constants and the Tooltip's own `OPEN_DELAY` is gone. `MenuRootInternal` serves Menu, Submenu and Context Menu roots and reads `MENU_DEFAULTS.Root`, whose values the other two specs share; `DialogRootBase` serves Dialog, Alert Dialog and Drawer and reads `DIALOG_DEFAULTS.Root.modal`. Literals left: `defaultTriggerId ?? null` in the Dialog, Popover, Tooltip, Preview Card and Menu roots, Drawer's `defaultSnapPoint` fallback, `MenuRootInternal`'s internal `isSubmenu`, `virtualFocus`, `allowEscape` and `resetOnPointerLeave`, the menu filter's `defaultValue ?? ''`, Select Root's `defaultValue`, Autocomplete Root's `defaultValue ?? ''`, Toast Root's `swipeDirection` (`['down', 'right']`, not spec data), Dialog Popup's `finalFocus`, and the icon glyphs (Select Icon and Scroll Arrows, Navigation Menu Icon); none is a documented default.
- The other components' defaults (BN-297): Accordion, Avatar, Button, Collapsible, Field, Form, Meter, Number Field, OTP Field, Progress, Scroll Area, Separator, Slider, Tabs, Toggle, Toggle Group and Toolbar read their documented defaults from core's spec the same way (62 reads of 60 paths), including the merged `'aria-roledescription'` of Number Field Input (`NUMBER_FIELD_DEFAULTS.Input['aria-roledescription']`) and Tabs Root's `defaultValue === undefined ? TABS_DEFAULTS.Root.defaultValue : …`. Checkbox, Checkbox Group, Switch, Radio, Radio Group, CSP Provider and Direction Provider write no literal for their documented defaults: they read a prop for its truthiness (`Boolean(props.disabled)`, `props.keepMounted ||`) or pass it on (`resolveDirection`, the Scroll Area's `overflowEdgeThreshold`, the Field's `validationMode`, the Toolbar's `loopFocus`). Literals left: `NumberFieldStepperButton`'s `nativeButton ?? true` (shared by Increment and Decrement), and the undocumented `disabled ?? false` of Button, Tabs Tab and Toolbar Root and the `defaultValue` fallbacks of Checkbox Group, Toggle Group, Number Field, OTP Field and Slider.
- Calendar and RangeCalendar (new, not in upstream; spec `docs/design/log/calendar.md`; parts only since BN-497): the six calendars (with MonthCalendar, MonthRangeCalendar, YearCalendar and YearRangeCalendar) share one set of parts over dom's calendar layer (`defineCalendar`), made once in `src/internals/calendar.tsx`: `createCalendarRoot(primitive)` is `createParts(primitive, { root: 'div' }, capability, extra).Root`, `extra` giving the internal `direction` and `valueWithoutHandler` options. The capability runs `CalendarFieldLink` (`write()` in the body and from a deferred render effect, `sync()` in an effect), provides the instance to the parts as one family context, and renders the hidden input, the range's end input, one `entry` input per hidden entry and the status region as the Root's next siblings. Previous, Next, Heading, ViewTrigger, HeaderCell, Cell, Day, Month and Year are `usePart` over their slot; Grid, MonthGrid and YearGrid are `usePart` inside the grid context of their unit, and their function child is called once, untracked, with a live object whose `weeks`, `weekdays` and `rows` keep their identity until an entry changes, so a `<For>` over them keeps its rows across focus and selection updates. `GridHeader`, `GridBody` and `GridRow` are keyed slots (`calendarSection`, a `createUniqueId()` key, BN-634), a plain element outside a Root; WeekCalendar renders them over its own instance. The Cell takes `date`, `month` or `year` and shares its unit with Day, Month and Year through the cell context. The roving focus, the keys, the range preview, the controlled and uncontrolled value, view and page, the form reset of the month and year roots and the development warnings are dom's.
- Pagination (new, not in upstream; spec `docs/design/log/pagination.md`; on the primitive since BN-529): `createParts(paginationPrimitive, paginationTags, paginationRoot)`, where the `paginationRoot` capability gives the roving group its text direction (`api.setRtl`, from `useDirection`) and keeps an accessor of whether the root has `getPageHref` for the controls (`getPageHref` is a callback, which the instance does not track). Item, First, Previous, Next and Last are `usePart` over the primitive's slots, keyed with `key` (a `createUniqueId()`, the roving group's identity), and made again when the root gains or loses `getPageHref`, since the element is `getPaginationControlTag`'s (`a` or `button`). `Pagination.Collection` is a keyed `<For>` over the model's entries (`getPaginationPrimitiveModel` through `useSelect`); its function child is called once per key, untracked, with `(entry, index)` (`index` an accessor), and an Ellipsis reads its side from the entry the Collection provides. `Pagination.Value`'s function child is called once with a live object of the values (`getPaginationValues`). Each default `<option>` of `PageSize` carries the `selected` attribute, on the server and in the browser: the `select`'s `value` is set before its options exist on the first render and Solid sets `selected` as a property only, and `PageSize` gives the `select` a null `value` on the server, which Solid writes no attribute for. Status and the development value check are the primitive's (`watchStatus`, `watchValue`).
- Rating and RatingDisplay (new, not in upstream; spec `docs/design/log/rating.md`; parts only since BN-508): Rating's Root is `createParts(ratingPrimitive, ratingTags, groupField, extra).Root`. `groupField` links the Field as RadioGroup's does (`RatingFieldLink`: the tab-stop star is the Field's control) and renders the hidden input (the `input` slot, `type` from `getHiddenInputType`, refs: `inputRef` and the Field's `validation.inputRef`) after the Root; `extra` gives the `direction` and the hydration-safe `locale` (`useFormatLocale`). Item is the generic part. `Rating.Value` is `usePart` over `value`, its default children from `ratingModel` through `useSelect` and its function child `(value, previewValue)`. `Rating.Clear` passes `named` (an `aria-label`, `aria-labelledby`, a string or number child, else its rendered text read in an effect after the children render; the server and the hydration keep `labels.clear`). RatingDisplay is `createParts(ratingDisplayPrimitive, ratingDisplayTags)` with the hydration-safe `locale`.
- FileUpload (new, not in upstream; spec `docs/design/log/file-upload.md`; parts only since BN-515, `docs/design/log/as-built/515-solid.md`): `createParts(fileUploadPrimitive, fileUploadTags, fileUploadField, extra)`; every other part is `usePart` on the Root's instance. `extra` gives the hydration-safe `formatLocale` (`useFormatLocale`). The Root's capability makes dom's `FileUploadFieldLink` with the file input's id (`useLabelableId`), writes it in the body and from a render effect and syncs it from an effect, and renders the file input and the status region as the Root's last children (made once, after the author's, so the hydration order is the server's; an author's function child is wrapped). The input takes the Root's `inputRef` and the Field's `validation.inputRef` from its ref. A Dropzone and a Trigger make a `key` with `createUniqueId()`; the Dropzone provides it and the Trigger passes it as `zone`. The List selects the value and the rejections, provides `rejected` and calls a function child with `(file, index)` from a keyed `<For>` (`index` an accessor; a function of no parameters is an accessor of JSX); an Item makes a key and provides a `FileUploadPartItem` memo that holds while its file and list stay, which the parts inside read as the internal `item` prop. ItemName, ItemSize and ItemError default their children from the item (a function child of ItemSize gets `(formatted, bytes)`, ItemError's gets the errors); ItemRemove and Clear pass the text of their resolved children as `text` (`withChildrenText`, as Clipboard's Trigger). ItemPreview asks the instance for its image (`api.attachPreview(item)`) from an effect, a microtask after the Item's element bound, and asks again in its cleanup, with the Item unbound, so the URL is revoked at once. Everything else (the drag verdicts, the picker, drops, pastes, the queue) is the primitive's.
- ColorPicker (new, not in upstream; spec `docs/design/log/color-picker.md`; parts only since BN-511, `docs/design/log/as-built/511-solid.md`): `ColorPicker.Root` renders `Popover.Root` around `createParts(colorPickerPrimitive, colorPickerTags, pickerField, extra).Root`, and keeps the Root's instance in a holder (an internal `instanceRef` prop the capability fills) for the popup's open change, which runs outside it: it cancels an open while the picker is disabled and calls `api.flushInputs` before a close. `extra` gives the Popover's `open` and popup element, the direction, the hydration-safe `formatLocale` and the Root's `aria-label` and `aria-labelledby`. The capability writes `ColorPickerFieldLink` in the body (and again from a deferred render effect when the Field's state, the label or the description changes), syncs it from an effect of the model, and renders the `hiddenInput` part after the Root with the Field's `validation.inputRef` and `inputRef`. The Area, ChannelSlider, Wheel and Input are `createParts` over their own primitives, linked by the internal `root` option (`scopeOf` in `color-picker/context.ts`); Input adds the `named` prop. A Thumb renders `usePart` over `thumb` with its children (a function child is called with the thumb's state) followed by its range inputs (`ScopeInput`: the `input` slot, with an id given as `id` and `inputId`); it puts back a range input change the picker did not keep, as a controlled input does, when the `change` reaches it (`rangeInputs`). Trigger and Popup wrap Popover's parts with `getColorPickerTriggerProps`, `getColorPickerPopupLabel` and `getColorPickerPopupInitialFocus`; the Popup's `focusin` and `focusout` are the picker's focus. EyeDropper and Trigger count as named by their rendered text (read after the children render). `ChannelInput` is NumberField inside empty Field and Labelable contexts, with `render` returning its children; Swatch is ColorSwatch, which reads the picker's model through `useOptionalColorPickerRootContext`.
- ColorSwatch and ColorSwatchPicker (new, not in upstream; spec `docs/design/log/color-picker.md`; parts only since BN-510): ColorSwatch is `createParts(colorSwatchPrimitive, colorSwatchTags, undefined, extra).Root`; ColorSwatchPicker's Root is `createParts(colorSwatchPickerPrimitive, colorSwatchPickerTags, groupField, extra).Root`. `extra` gives the enclosing `ColorPicker.Root`'s model as `picker` (and, for the picker, its `actions` as `pickerActions`), the hydration-safe `formatLocale` (`useFormatLocale`) and, for the picker, the `direction`. Outside a `ColorPicker.Root`, `groupField` links the Field as Rating's does (`ColorSwatchPickerFieldLink`: the tab-stop item is the Field's control) and renders the hidden input (the `input` slot, `type` from `getHiddenInputType`, refs: `inputRef`, read once, and the Field's `validation.inputRef`) after the Root; inside one it adds neither. `ColorSwatchPicker.Item` is `usePart` over `item`, made again when `nativeButton` changes (a `button` or a `span`); `ColorPicker.Swatch` is the same ColorSwatch.
- Carousel (new, not in upstream; spec `docs/design/log/carousel.md`; parts only since BN-534): `createParts(carouselPrimitive, carouselTags, carouselRoot, carouselRenderer)` (`src/carousel/CarouselRoot.tsx`) over `dom/carousel`. The `renderer` option `{ rtl }` follows `useDirection()` through a memo (one object per direction). The Root's capability runs `instance.api.sync()` from `onSettled` and from an effect of one `useSelect` over the model, the rotation, `playing` and the options the controller reads (`scrollBehavior`, `snapType`, `mouseDrag`, `autoplay`, `autoplayInterval`, `renderer`), which is what React's every-commit `sync()` follows. A Slide's key is a `createUniqueId()` made once (`merge(props, { key })`), also its generated id; the primitive sorts the Slides by DOM order. Previous, Next, AutoplayControl and Tab pass `hasChildren` (`'children' in props`, so reading it creates no nodes). `TabList`'s function child is called once per page (a `For` keyed by the page index, a page whose `start` and `end` are getters) only when it takes a parameter; a function of no parameters is the part's own children (an accessor, as the neutral layer hands them). `Value` writes the core text without children and calls a function child with `{ value, page, pageCount }`. The Viewport renders the prehydration script after its element, with the CSP nonce, while hydrating and with `renderBeforeHydration`. A Tab outside a TabList renders and selects its page. The old contexts, the `CarouselController` wiring and the `CompositeList` registration are deleted; the idiom tests are `test/carousel-idioms.test.tsx` (ran on the old code first, 18 tests).
- SortableList (new, not in upstream; spec `docs/design/log/sortable-list.md`, decision 72; BN-518): the five parts of the mirror (Root, List, Item, Handle, MoveButton) on dom's `sortableListPrimitive`. The Root is `createParts(sortableListPrimitive, sortableListTags, sortableListRoot, direction)`; `sortableListRoot` makes `SortableListFieldLink`, writes it in the body and from a render effect, and syncs it with `api.afterRender()` in an effect over the id, the value, `disabled`, `readOnly`, `form`, the names and the Field's label and description ids. It renders the author's children inside empty Field, Labelable and Fieldset contexts, then the `instructions` and `status` parts, one hidden input per entry and the validation input (its focus calls `focusFirstHandle()`). The List renders a function child through `For` (a reorder moves the Items' elements and keeps their focus). An Item makes its `key` with `createUniqueId()` and provides its value and `disabled` as accessors; a Handle and a MoveButton (`useSortableListItemPart`) take them as slot props. `test/sortable-list-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/518-solid.md`.
- JsonTreeView (new, not in upstream; spec `docs/design/log/json-tree-view.md`, decision 73; BN-519): eight parts (Root, Item, ItemContent, ItemToggle, Key, Value, Count, Group) on dom's `jsonTreeViewPrimitive`. The Root makes the instance with `usePrimitive`, provides it as Tree's instance (so ItemContent and ItemToggle are Tree's) and renders the rows from the instance's `getRoots()` (a Group's from `getMembers(node)`) through `For`, the Virtualizer when `virtualized`, the Empty part, then the `status` and `descriptions` parts. Item reads the node's id as its Tree value; Key, Value and Count read their row's node and give their pieces (matches in a `mark`) as children, from `useDerived` over the instance. `test/json-tree-view-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/519-solid.md`.
- InfiniteScroll (new, not in upstream; spec `docs/design/log/infinite-scroll.md`, decision 75; BN-517): the eight parts of the mirror (Root, Feed, Article, Sentinel, Trigger, Loading, Error, End) on `dom`'s `infiniteScrollPrimitive`. The Root is `createParts(infiniteScrollPrimitive, infiniteScrollTags, infiniteScrollRoot)`: its capability renders the status region as its last child, and `createCommit` (`internals/commit.ts`) runs `api.afterRender()` after the snapshot, the Root's option props and a counter the Articles bump when they mount or leave (React re-renders the Root when the items change; Solid does not). The other parts are `usePart` on the Root's instance; a part a side can hold more than one of makes its `key` with `createUniqueId()`, and a part inside a Sentinel takes the Sentinel's side from a context (`infinite-scroll/context.ts`). `test/infinite-scroll-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/517-solid.md`.
- OverflowList (new, not in upstream; spec `docs/design/log/overflow-list.md`, decision 76; parts only since BN-535): the four parts, `createParts(overflowListPrimitive, overflowListTags, overflowListRoot, overflowListRefs)` and `HiddenItems`, which is no slot. The Root's capability runs `instance.api.afterRender()` in an effect of the props the row is measured by and the snapshot, and with `renderBeforeHydration` renders the prehydration script (with the CSP nonce) once, as its last child, only while hydrating; the primitive writes the markers on Items and the Indicator until `hydrated`. `actionsRef` takes a ref object, a callback or an array: the Root hands the primitive one callback over the author's refs (`overflowListRefs`). An Item's key is an object made once. While hydrating, the Root mounts the controller a microtask after its bind, so its first pass sees the Items (their effects run after the Root's then). A function child of the Indicator is called with `{ hiddenCount, label }` read through `useDerived` (`src/internals/derived.ts`), which follows `labels` where the part's own state does not. `HiddenItems` is a `For` with `keyed={false}` over `getOverflowListHiddenItems`. A part with a `render` hands the render its children as an accessor, read when the render does, not in a memo made with the part (`usePart`); the first call makes them once, in a root of the part with the contexts of the caller (BN-683), so the Items of an `OverflowList.Root` rendered by `Toolbar.Root` find the Root's context on the server too (BN-602). Either nesting is measured: with a `render`, the Root mounts the controller a microtask after its bind too, since the outer part reads the Items only when it is made (BN-620). Tabs: the active-tab sync does not move the tab stop back onto a tab with a `[hidden]` ancestor in the list (row 31).
- VisuallyHidden (new, not in upstream; spec `docs/design/log/visually-hidden.md`, decision 77; on the primitive since BN-524): `createParts(visuallyHiddenPrimitive, visuallyHiddenTags)`, one `span` part whose `style` is the hidden style; the app's `style` follows it and `class` is added; its state is empty. `src/visually-hidden/index.ts` re-exports core's `visuallyHiddenStyle` and `visuallyHiddenCssText`; in Solid the exported form to use is the text, `style={visuallyHiddenCssText}`.
- SkipNavLink (new, not in upstream; spec `docs/design/log/skip-nav-link.md`, decision 78; on the primitive since BN-524): `createParts(skipNavLinkPrimitive, skipNavLinkTags)`, one `a` part. `targetId` is an option of the primitive; `href` is the primitive's (`#` and the target), so an app `href` does not replace it. The primitive keeps `focused` and `pressed`, releases the press with `trackSkipNavLinkPress` and reveals a link that already has focus when it binds; its click runs `activateSkipNavTarget`. The app's `onClick` with `preventBaseUIHandler()` skips the primitive's.
- LiveAnnouncer (new, not in upstream; spec `docs/design/log/live-announcer.md`, decision 79; on the primitive since BN-525): `createParts(liveAnnouncerPrimitive, liveAnnouncerTags)` with the root's children replaced by the `Polite` and `Assertive` parts (`merge(props, { get children })`, so the app's children are dropped). Once the three elements are bound the primitive registers the announcer with `registerLiveAnnouncer`. The entry re-exports dom's `announce` and core's `AnnounceOptions` and `LiveAnnouncerPoliteness`.
- Hotkeys (new, not in upstream; spec `docs/design/log/hotkeys.md`, decision 85): no part and no primitive. `src/hotkeys/index.ts` re-exports dom's `registerHotkey`, `matchesHotkey` and `getHotkeyKeys`, core's `isValidHotkey` and the types `HotkeyCallback`, `HotkeyPlatformOptions` and `RegisterHotkeyOptions`, as `announce`. Register in `onSettled` and return the cleanup: `onSettled(() => registerHotkey('Mod+K', open, { control: button }))` (a ref is read there, after the element exists; the returned function runs on cleanup, and nothing registers on the server).
- Presence (new, not in upstream; spec `docs/design/log/presence.md`, decision 86): one part, a `div`: `usePrimitive(presencePrimitive, ...)` and `usePart(instance, 'presence', rest, 'div')`, with the options `present`, `keepMounted` and `onPresentChangeComplete`. The renderer option is `{ flushSync, hydrating }`: `flushSync` runs the write and `flush()`, and `hydrating` is `isServer || isHydrating()`, cleared by a microtask after `onSettled` (true on the server and until the part has bound, so hydrated markup does not enter). The renderer calls the slot's `watchProps` listeners after each evaluation while the binding is `watching` (see the log's "As built (Solid)").
- Splitter (new, not in upstream; spec `docs/design/log/splitter.md`; parts only since BN-531): `createParts(splitterPrimitive, splitterTags, splitterRoot)`, where the `splitterRoot` capability writes the direction (`api.setRtl`, in the body and from a render effect) and `SplitterRoot` adds the internal options `flush` (a drag's change runs in `update()` then Solid's `flush()`) and `fallbackShare`. A Solid Root cannot read its children's props before they render, so each Panel registers its `value` and `defaultSize` with the Root while it is made and the Root computes `getSplitterFallbackShare` from them (a signal in the browser, a plain list on the server); a Panel makes its element in a lazy memo, so the Panels of one Root have all registered when the first is made, and the memo gives the instance the share (`instance.update`) before the Panel's first evaluation, which keeps the server's HTML and the first client render equal; a Separator makes its element in a lazy memo too, so it follows the Panel before it, whose values it renders until the controller has the elements. Panel and Separator are `usePart` over the Root's instance with a `createUniqueId()` key (the Panel's is its `value`, the app's `id` wins its id) and `withLiveProps`, which follows the props a spread gains later (`withProps` copies the keys once). The registries, the document order, the sizes and the controller are dom's. The idiom audit is `test/splitter-idioms.test.tsx` (ran on the old code first); `docs/design/log/as-built/531-solid.md`.
- Breadcrumb (new, not in upstream; spec `docs/design/log/breadcrumb.md`; on the primitive since BN-529): the Root is `createParts(breadcrumbPrimitive, breadcrumbTags).Root`; the other parts are `usePart` over the Root's instance, or over an instance of their own (`usePrimitive`) outside a Root, as they rendered before (only the Collection throws without a Root). Separator and Ellipsis default their children to dom's `BREADCRUMB_SEPARATOR_TEXT` and `BREADCRUMB_ELLIPSIS_TEXT`. `Collection` maps dom's `getBreadcrumbCollectionEntries` (the Root's `labels` through `useSelect`) with a `<For>` keyed by `entry.key`; its function child is called once per key, untracked, with `(entry, index)` where `index` is an accessor and the entry's fields are getters over the keyed entry, so `first`, `last`, the hidden levels and the label follow the trail. The `maxItems` warning is dom's `warnBreadcrumbCollapse` in an effect of the three counts; the Separator-in-Item one is the Separator slot's `bind`.
- PasswordInput (new, not in upstream; spec `docs/design/log/password-input.md`; parts only since BN-505): Root is `createParts(passwordInputPrimitive, passwordInputTags, undefined, extra).Root`, where `extra` gives the internal `fieldDisabled` from the Field; Toggle and Indicator are the generic parts (Toggle drops `type`, `disabled` and `form`). Input is `createParts(passwordInputInputPrimitive, passwordInputInputTags, formControl).Root` given the Root's instance (`root`), without `type` and `disabled`. Outside a Field the Input's id is the control's own; there is no labelable scope of the Root's.
- ImageCropper (new, not in upstream; spec `docs/design/log/image-cropper.md`; BN-516): the seven parts on `dom`'s `imageCropperPrimitive`. The Root is `createParts(imageCropperPrimitive, imageCropperTags, imageCropperField)` with the hydration-safe `formatLocale` as an internal prop; `imageCropperField` makes `ImageCropperFieldLink`, writes it in the body and from a render effect (the Field state, the label and description ids) and syncs it with `createCommit` after the parts that mounted in the same pass are bound, over every option, the crop and the Field's; the hidden input follows the Root and takes `inputRef` and the Field's `validation.inputRef`. The Area adds its visually hidden instructions as its last child; every Handle is `aria-hidden` with no tab index (decision 201). The other parts are `usePart`. `test/image-cropper-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/516-solid.md`.
- Composite (new, not in upstream; spec `docs/design/log/composite.md`; parts only since BN-526): `createParts(compositePrimitive, compositeTags, composite)`; the `composite` capability writes the direction on the roving group (`api.setRtl`, in the body and from a render effect). `Composite.Item` is `usePart` over `item` with a `createUniqueId()` key, `guessCompositeIndex(instance, key)` once (when it has no `index`) and the app's `tabIndex` and `tabindex` hidden, so the roving one is written; its props follow the app's through `withLiveProps`. The tab stop, the grid, typeahead, `onLoop`, the derived skipped indices and `onMapChange` are the primitive's. The neutral layer's `fixtures/Composite.tsx` (upstream's Combobox tests render a `CompositeRoot` around an input) is the Composite part with a `tag` (BN-598); `useCompositeRoot` and the internal `CompositeRoot` are gone. The idiom audit is `test/composite-idioms.test.tsx` (ran on the old code first); `docs/design/log/as-built/526-solid.md`.
- SearchField (new, not in upstream; spec `docs/design/log/search-field.md`; parts only since BN-505): Root is `createParts(searchFieldPrimitive, searchFieldTags, undefined, extra).Root`, where `extra` gives `fieldDisabled` and the `renderer` `{ flushSync }` (the update, then Solid's `flush()`, so the controlled Input shows a change before its own event ends); Clear (without `type` and `form`) and Icon are the generic parts. Input is `createParts(searchFieldInputPrimitive, searchFieldInputTags, formControl).Root` given the Root's instance, without `value`, `defaultValue`, `onValueChange`, `disabled` and `readOnly`.
- Cascader (new, not in upstream; spec `docs/design/log/cascader.md`; BN-520): `Cascader.Root` is `createPickerRoot(cascaderPrimitive, { capability, provider: false, modal: true, direction: true })`, a Popover Root (inline too) around the primitive's Root. The capability is `useTreeForm` (`internals/tree-form.tsx`: the Field link, the validation input and the hidden inputs) and an effect that calls `api.sync()` when the columns, the revision, the text, the Input or the open state change. A part outside a Root warns (`warnCascaderPartOutsideRoot`) and renders nothing. `Columns` and `Column` are `usePart` over `columns` and `column` under their own contexts (the tree's id, the column as a memo of a plain copy of it, since the parts evaluate it outside a tracking scope); their function children are called once per column through a `For` keyed by the column's parent and once per item through a `For` keyed by the item, and the children are read in a memo created under the provider. `Item` provides its row (`{ value, column }`) to ItemText, ItemIndicator and ItemIcon. The Trigger is `PopoverTrigger` over `getCascaderTriggerAttrs` with the author's `onKeyDown`, `onFocus` and `onBlur` before the api's, the Popup `PopoverPopup` over `getCascaderPopupAttrs`, and the Input puts a controlled or canceled text back in a microtask. `test/cascader-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/520-solid.md`.
- SignaturePad (new, not in upstream; spec `docs/design/log/signature-pad.md`; parts only since BN-514, `docs/design/log/as-built/514-solid.md`): `createParts(signaturePadPrimitive, signaturePadTags, signaturePadField)`. The capability writes `SignaturePadFieldLink` in the body (and again from a deferred render effect when the Field's state, the label or the description changes) and syncs it from an effect of the strokes, the primitive's `revision`, the options the controller reads and the Field; it renders the `hiddenInput` part as the Root's last child (the children are a function of the Root's state, so a function child is still called with it) and the `status` part as the Root's next sibling. The Control renders the `stateText` part as its last child; Strokes renders a `For` (by index) of `path`s from `getSignaturePadPaths` and the stroke in progress in a `Show` over a boolean (a callback's accessor reads stale when the stroke ends); Clear, Undo and Redo and the Guide are `usePart`. A part outside a Root renders on its own detached instance with `outside` set, so it is inert and warns once bound; the instance is made in the part, not shared, since its generated ids come from the part's owner.
- FocusTrap (new, not in upstream; spec `docs/design/log/focus-trap.md`, decision 54; parts only since BN-526): `createParts(focusTrapPrimitive, focusTrapTags)`; `FocusTrap` renders its Root with the children as a function of the Root's state: the primitive's `beforeGuard` part, the app's children (a memo that reads `children` once: JSX makes its nodes on each read, and a second read made them again under other hydration keys) and `afterGuard`; the guards are present while `active`. Activation, `inert`, the guards' handlers and `onActiveChange` are the primitive's. The idiom audit is `test/focus-trap-idioms.test.tsx` (ran on the old code first); `docs/design/log/as-built/526-solid.md`.
- Virtualizer (new, not in upstream's release; spec `docs/design/log/virtualizer.md`; BN-517): `Virtualizer` is `createParts(virtualizerPrimitive, virtualizerTags, virtualizerRoot).Root` with the host, its state and the direction as internal props. `virtualizerRoot` draws the rows from `getVirtualizerPartView` (selected with `useSelect`): the spacer, the window, the keyed rows, the groups, the trailing wrapper and, in the table layout, the Root's `<tbody>` (through `render`) with the padding `<tbody>`s around it; `createCommit` runs `api.afterRender()` after each change of the snapshot, the collection and the options. The `children` template is called once per key and index, untracked, with `(item, index, props)`: `props` is a live view of the row's props, so `<tr {...props}>` follows the window. A host shares its registry, its state accessor and the Item view through contexts (`virtualizer/context.tsx`, unchanged); its Items read their index and `elementProps` from the view. Listbox, Combobox and Autocomplete, Select, Tree, Tree Select, Cascader (a host per Column, grouped by level), Grid List and DataTable are hosts. `test/virtualizer-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/517-solid.md`.
- MeterGroup and ProgressGroup (new, not in upstream; spec `docs/design/log/meter-group.md`, decision 55; on the primitives since BN-528): `createParts` over `meterGroupPrimitive` and `progressGroupPrimitive`, plus one over each `...ItemPrimitive` for the Item, `ItemLabel` and `ItemValue`; `src/internals/range-group.tsx` holds what the two share. The Item gives the primitive the enclosing group's instance as its internal option `root` (`createParts`'s `extra`) and its children are followed by the hidden `x` (`withRangePresentation`). The group's `Value` and the Item's `ItemValue` take their children from dom's `get...ValueChildren` and `get...ItemValueChildren` with `useFormatLocale` (`en-US` through hydration), following the options through `useSelect`. The development warnings are the primitive's.
- AngleSlider (new, not in upstream; spec `docs/design/log/angle-slider.md`, decision 56; parts only since BN-509): `createParts(angleSliderPrimitive, angleSliderTags, formControl)`; Control, Indicator and Marker are the generic parts, Label is the generic part without an `id` (it derives it from the Root's), Value is `usePart` over `value` (its default children and its function child `(formatted, value)` from `formatAngleSliderValue` with the hydration-safe `useFormatLocale`). The Thumb is Slider's: its children are followed by the nested range input (the `input` slot, made once) that takes the Thumb's `aria-*`, `getAriaValueText`, `inputRef`, `tabIndex` and handlers; its blur and focus handlers do not run while a key restores `:focus-visible`. The input follows the primitive's `change`, and the Thumb puts back a change the parent did not keep when the `change` reaches it. The development warning is the primitive's.
- Clipboard (new, not in upstream; spec `docs/design/log/clipboard.md`, decision 57; on the primitive since BN-525): `createParts(clipboardPrimitive, clipboardTags)`. The Root's children are followed by the `Status` part (made once, whatever a function child reads); `Value` shows `getClipboardInputValue` of the option unless given children; the Trigger resolves its children once ahead of its element (`withChildrenText` in `src/internals/triggerText.ts`: a function child gets the part's state) and gives the primitive their text as its internal `text` prop, skipping a child whose own tag is `aria-hidden` (`getNodesText`, exported from the Trigger for the other triggers), so the server names it; once bound the primitive observes the rendered text. The ids that name the Input, the Label and the Trigger are the primitive's references.
- QrCode (new, not in upstream; spec `docs/design/log/qr-code.md`, decision 58; on the primitive since BN-527): `createParts(qrCodePrimitive, qrCodeTags)`, with the Frame an `svg` and the Pattern a `path` (created through `dynamic`, which gives it the SVG namespace). The DownloadTrigger is named as Clipboard's Trigger (`withChildrenText`, the `text` prop). `encodeQrCode`, `qrCodeToSVG`, `qrCodeToDataURL` and `qrCodeToBlob` are re-exported from the `qr-code` entry.
- Timer (new, not in upstream; spec `docs/design/log/timer.md`, decision 59; parts only since BN-533): `createParts(timerPrimitive, timerTags, timerRoot)`; the defaults are the primitive's. The Root's capability runs `instance.api.sync()` in an effect of the options the controller is configured by and the value, and makes the `status` part once as the Root's last child (`followedBy` in `src/internals/children.ts` keeps a function child of the state). The Value makes its `valueSpoken` and `valueDrawn` parts once, fed by `getTimerValueText`; Segment, SegmentLabel and Separator read the dom text helpers through `useDerived`, which also follows their `unit` prop. The Trigger resolves its children ahead of its element (`withChildrenText`), as Clipboard's does. A part outside a Root takes the detached instance with `outside` set: it renders its own props and children, has no state (`{}` to a function of it) and warns once bound.
- FloatingPanel (new, not in upstream; spec `docs/design/log/floating-panel.md`, decision 60; parts only since BN-531): the twelve parts are `popupParts(floatingPanelPrimitive, floatingPanelTags, 'FloatingPanel')` (`FloatingPanelRoot.tsx` exports it as `parts`), Trigger, Portal, Title, Description and Close included (they keep Dialog's prop types and throw the floating panel's error outside a Root), and `FloatingPanelHandle` is dom's class (`handle.ts`). Maximize and Minimize are `usePart` with a `createUniqueId()` key and `withChildrenText` (the children resolved ahead of the element, their text the internal `text` prop, so the first render names a toggle with no text by `labels`). The Popup adds an `onSettled` that calls the controller's `connect()` again: the runtime of a panel that is open from the start measures its boundary when the instance is made, before an element made by the same pass is in the document (its `clientWidth` is 0). The controller, the model, the stage, the geometry, the keys and the stack are dom's. The idiom audit is `test/floating-panel-idioms.test.tsx` (ran on the old code first; the four rows that need a layout skip in jsdom); `docs/design/log/as-built/531-solid.md`.
- Marquee (new, not in upstream; spec `docs/design/log/marquee.md`, decision 61; parts only since BN-534): `createParts(marqueePrimitive, marqueeTags, marqueeRoot, marqueeRenderer)` (`src/marquee/MarqueeRoot.tsx`) over `dom/marquee`. `MarqueeRoot` renders the keyframes `<style nonce innerHTML>` before the Root's element (as ScrollArea does; the primitive's Root has no first child to give it), unless the CSP context disables style elements. The capability runs `instance.api.sync()` from `onSettled` and an effect of the snapshot, `playing` and the options that shape the motion; a Content copy runs it once more when it settles, because the controller puts a copy's animation in step on the first `sync` after it is bound. `Content` is one part per copy (`1 + getMarqueeCopies`, a `For` over the copy indices), each reading `props.children` itself so every copy creates its own nodes, and copies take no consumer `ref`. `PlayControl` is `withChildrenText(props, instance, 'playControl')`, so a control with a visible text gets no generated `aria-label`. A part outside a Root renders on a detached instance made with the `outside` option and warns from the primitive. The old context, the `MarqueeController` wiring and `MarqueeViewportContext` are deleted; the idiom tests are `test/marquee-idioms.test.tsx` (ran on the old code first, 14 tests).
- Scheduler (new, not in upstream; spec `docs/design/log/scheduler.md`, decision 63; BN-504): `Scheduler.Root` is `createParts(schedulerPrimitive, { root }, schedulerRoot, extra)`: the capability appends the `status` part as the last child of the Root's element (`followedBy`), calls `api.sync()` in an effect of the revision, the model, `today`, `now` and `scrollToTime`, and gives `actionsRef` the controller's actions; `extra` gives the primitive the provided text direction and the Events' id prefix. Every other part is `usePart` over its slot, outside a Root with the warning and the error of the mirror. A Grid's and an Agenda's children function is called once with a live object whose lists keep their identity while the model holds (a gesture's preview changes only `placeholder`), so the rows an app maps are not made again by a drag. The Grid and the Agenda hold their `keydown`, `pointerdown`, `mousedown` and `click` events until the delegated handlers of the parts inside them have run (`internals/keydownDeferral.ts`, the way a popup holds its keys), so a handler that prevents one stops the controller. The navigation buttons are named by the text of their children (`withChildrenText`, as Clipboard's Trigger), which the primitive reads again from the element once it is bound. GridHeader and GridBody provide the section their RowHeaders read; the Agenda provides `inAgenda` to its Events and an AgendaDay its date and heading id to its AgendaHeading. `test/scheduler-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/504-solid.md`.
- SegmentGroup (new, not in upstream; spec `docs/design/log/segment-group.md`, decision 62; on the primitives since BN-530): the Root is `createParts(segmentGroupPrimitive, segmentGroupTags, segmentGroupField)` and the Item `createParts(segmentGroupItemPrimitive, segmentGroupItemTags, radioParent)`; `segmentGroupPrimitive` and `segmentGroupItemPrimitive` are `RadioGroup`'s and `Radio`'s primitives extended in dom (`extend`), so the roving focus, the Field link and the hidden inputs are theirs. The Root's capability is RadioGroup's own (`radioGroupField`). Each Item provides the group's instance as the `RadioGroup` context around its own parts, so its `radioParent` links it as it links a RadioGroup, and a labelable context with no control id and no label id (descriptions pass through), so a Field's label names the group and not each Item. The Root passes `hasValueChangeHandler` (`onValueChange !== undefined`) for the controller's development warning. The Indicator is the slot's `usePart` followed by the prehydration script while hydrating, as Tabs.Indicator.
- MediaPlayer (new, not in upstream; spec `docs/design/log/media-player.md`, decision 64; on the primitive since BN-537, `docs/design/log/as-built/537-solid.md`): the Root is `createParts(mediaPlayerPrimitive, mediaPlayerTags, mediaPlayerRoot, extra)`; `extra` gives the direction (`rtl`) and `mediaPlayerRoot` renders the `status` part as the Root's last child and runs `api.sync()` (the controlled settings; dom runs the development checks once, a microtask later, after the parts bound) from an effect of the snapshot and every option, from the Root's settling on. Every part is `usePart` on the Root's instance (`useMediaPlayerInstance`, which throws the old error outside a Root); the six buttons are one `useMediaPlayerButton` that passes the children's text (`withChildrenText`, an `aria-hidden` child is skipped) and the Time renders the `timeSpoken` and `timeDrawn` slots and ignores its children, as React's (decision 179). `Seek` and `Volume` are Slider's Root with `merge(omit(props, ...), own)` over `useMediaPlayerView` (the snapshot, labels, locale and `disabled` followed from the instance); `SeekThumb` and `VolumeThumb` wrap Slider's Thumb with the name and the value text; `SeekBuffered` gives its slot the Slider's orientation. `test/media-player-idioms.test.tsx` is the idiom audit.
- MentionInput (new, not in upstream; spec `docs/design/log/mention-input.md`, decision 66; on the combobox primitive since #566; its own primitive since BN-513, `docs/design/log/as-built/513-solid.md`): `popupParts(mentionInputPrimitive, mentionInputTags, 'MentionInput', undefined, mentionInputRoot, fieldIdentity)`, the Combobox runtime with `mentionInputKind`. The Root's capability is Combobox's (`comboboxRoot(mentionInputKind)`) with the status region after its hidden input; the Root's `inputRef` goes to the Input through a context and is left out of the primitive's options. The Input is `usePart` for `input` as a `textarea`: its `id` is the author's, else the Root's, else a generated one, `disabled` joins the Field's and the Root's, the text is the primitive's `value` (a live text, written when it differs from the DOM) and `prop:defaultValue` (a form's reset), `spellcheck` is written as text, and `input` and `compositionend` put a text the app did not take back in a microtask. The other parts are Combobox's, whose state carries the Root's; the Positioner adds `align: 'start'` and `dir`. The runtime holds what the kind's `setup` asks of `afterEffects` (the checks and the lock) for the Root's commit (`holdEffects`, BN-596), which for a kind with its own input (`ComboboxKind.detached`) runs a microtask after the Root settled, once the Input is bound.
- TokenField (new, not in upstream): `src/token-field/`, `tokenFieldPrimitive` with `comboboxRoot(tokenFieldKind, 'textarea')`. The Input sets the first value's content once; the controller writes it after that.
- TransferList (new, not in upstream; spec `docs/design/log/transfer-list.md`, decision 65; on the primitives since BN-521, `docs/design/log/as-built/521-solid.md`): the Root is `createParts(transferListPrimitive, transferListTags, transferListRoot, extra)` and each List `createParts(transferListListPrimitive, transferListListTags, transferListListRoot)` with the Root's instance as `root`; the other parts are `usePart`. `transferListRoot` is the Field side (`TransferListFieldLink` written in the body and from a render effect, `api.sync()` in an effect of the value and every option the controller reads) and renders the children inside empty Field, Labelable and Fieldset contexts, then the hidden entries, the validation input and the `status` part as the element's last children; `extra` gives the direction, `hasValueChangeHandler` and `actionsRef` composed over `RefInput`. The side part provides its side and the ids of its List, Empty and Label from inside its own children, so on the server its List registers its selection before the Actions after it are rendered. A List's capability shares its Virtualizer registry with a `Virtualizer` among the children, calls a function child once per shown item (`For`) and renders the hidden input after the element (its style as text). An Item makes its key, takes the Virtualizer row's `elementProps` and provides its value to its ItemIndicator, which stays mounted through its exit. The Action's default name and the Filter's controlled-switch warning are dom's (BN-521 fix-up, `docs/design/log/as-built/521-522-fixup.md`). `test/transfer-list-idioms.test.tsx` is the idiom audit.
- MaskedInput (new, not in upstream; spec `docs/design/log/masked-input.md`, decision 67; parts only since BN-506): Root is `createParts(maskedInputPrimitive, maskedInputTags, formattedControl, extra).Root`, where `extra` gives `hasValueChangeHandler`, and outside a Field it opens a labelable scope of its own (`createLabelable`). `formattedControl` is `formControl` for a primitive that renders its control and its form input itself: the hidden input (the `input` slot) is the Root's last child, the Field's control element is the instance's `controlElement`, and the Root hears the control's focus by `focusin` and `focusout`. Input is `usePart` over `control` with `useLabelableId({ id })`, the first text of the model as its uncontrolled value (`prop:defaultValue`, and the `value` property in its ref on a client-only render; the controller writes every later one) and the misplaced-prop warnings. Guide is `usePart` over `guide`; its default children are the typed and remaining spans from `maskedInputModel`.
- CurrencyInput (new, not in upstream; spec `docs/design/log/currency-input.md`, decision 68; parts only since BN-506): wired as MaskedInput over `currencyInputPrimitive`. Symbol is `usePart` over `symbol` (the primitive renders it only with `currencyPlacement="outside"`), its default children the model's symbol.
- TextareaAutosize (new, not in upstream; spec `docs/design/log/textarea-autosize.md`, decision 69; parts only since BN-507): one part, `createParts(textareaAutosizePrimitive, textareaAutosizeTags, formControl).Root`; the author's `style` object is passed as `authorStyle`, and `rows` reaches the primitive as an option.
- WeekCalendar and WeekPicker (new, not in upstream; spec `docs/design/log/week-picker.md`, decision 71; parts only since BN-500, `docs/design/log/as-built/500-solid.md`): dom's `weekCalendarPrimitive` and `weekPickerPrimitive`. `createWeekCalendarRoot()` (`src/internals/week-calendar.tsx`) is `createParts(weekCalendarPrimitive, { root: 'div' }, capability, extra).Root`, `extra` giving the `direction` option. The capability runs `WeekCalendarFieldLink` (`write()` in the body and from a deferred render effect, `sync()` in an effect), provides the instance to the parts (`WeekCalendarContext`; `GridHeader`, `GridBody` and `GridRow` are its keyed slots, BN-634), renders the status region as the Root's last child and the hidden input as its next sibling (not for an internal `renderHiddenInput: false`, the WeekPicker's Calendar). Every part is `usePart` over its slot; Grid, Row and Cell provide the month, the first day and the date to the parts inside (`week-calendar/context.ts`), and `WeekCalendar.Grid` calls a function child once with a live view whose `weeks` and `weekdays` keep their identity until an entry changes, so a `<For>` keeps its rows. The Row, WeekNumber and name warnings are the primitive's. `WeekPicker.Root` (`src/internals/week-picker.tsx`) renders `Popover.Root` around the primitive's Root, hands it the Popover's open state and store, runs `api.openChange` around the author's `onOpenChange`, and renders the hidden input after the children. The Trigger and Popup take dom's `getWeekPickerTriggerAttrs` and `getWeekPickerPopupAttrs` under the author's props, the Trigger chains `onFocus` and `onBlur` and the Popup `onFocusOut` into the picker's `triggerFocus`, `triggerBlur` and `popupBlur`; a function child of `WeekPicker.Value` (one with a parameter) is called with the week; `WeekPicker.Calendar` renders the WeekCalendar Root with the Field and labelable contexts cleared.
- Tour (new, not in upstream; spec `docs/design/log/tour.md`; on the primitive since BN-536, `docs/design/log/as-built/536-solid.md`): the parts are `popupParts(tourPrimitive, tourTags, 'Tour', undefined, tourRoot)`. `tourRoot` hands a function child one live object of getters (`step`, `index`, `count`, `first`, `last`, `open`, read from the instance) and calls `api.commit()` from an effect of the shown step, `open` and `mounted` (focus for a step change, the view reset after an unmount). Progress, Previous, Next, Skip and Close render dom's `tourText` when they have no children (`withTourText`); the pointer blocker is dom's, first in the Portal. `TourHandle` and `createTourHandle` are dom's. `test/tour-idioms.test.tsx` is the idiom audit.
- DateField, TimeField and DateTimeField (new, not in upstream; spec `docs/design/log/date-field-research.md` section 7; parts only since BN-494 and BN-495): `createSegmentFieldRoot(primitive)` (`src/date-field/segmentField.tsx`) is `createParts(primitive, { root: 'div' }, segmentFieldCapability, extra).Root` over dom's `dateFieldPrimitive`, `timeFieldPrimitive` or `dateTimeFieldPrimitive` (the shared segment layer, `docs/design/log/as-built/494-core.md`); `extra` gives the `direction` option from `useDirection()`. The capability runs dom's `SegmentFieldLink` (`write` in the body and from a deferred render effect, `sync` in an effect), provides the instance to the shared `Input`, `Segment` and `Clear` (`usePart` over it, one set for the five fields; a function child of the Root reads the author's children inside the provider) and renders the value text and the hidden input (the Field's `validation.inputRef` and the author's `inputRef`) after the Root. `DateFieldRootImpl(props, kind)` calls the kind's Root for the pickers, `isDateUnavailable` becoming the kind's predicate. `dom`'s `DateFieldController` owns the segments' numbers, the typing and the focus; the segments' native listeners are registered by the parts' `bind`. `Input`'s children function is called untracked, again only when the segment list's structure changes (`sameStructure`), so typing never remounts the inputs; each `Segment` reads its fresh segment by `index`, an editable one as an `input` and a literal as a `span` through `Show`. A literal Segment's own children replace its text. The group carries no `aria-invalid` or `aria-describedby`; the segments get the Field's description and error ids from the link. `test/date-field-idioms.test.tsx` is the idiom audit of the five fields (it ran on the old code first); `docs/design/log/as-built/494-solid.md`, `495-solid.md`.
- DurationField (new, not in upstream): `createSegmentFieldRoot(durationFieldPrimitive)` (`src/duration-field/`) with DateField's `Input`, `Segment` and `Clear`; the value is an ISO 8601 duration string.
- DatePicker and DateRangePicker (new, not in upstream; spec `docs/design/log/date-picker-research.md` sections 6 and 10; parts only since BN-501, `docs/design/log/as-built/501-solid.md`): they compose Popover, DateField and Calendar over dom's shared picker layer (`definePicker`, `datePickerPrimitive`, `dateRangePickerPrimitive`). `createPickerRoot(primitive)` (`src/internals/picker.tsx`) renders `Popover.Root` around `createParts(primitive, {}, capability).Root`, hands the primitive the Popover's open state (`open`) and store (`popover`), and runs `api.openChange` before the author's `onOpenChange` (a canceled request calls no author handler) and `api.openChangeComplete` before `onOpenChangeComplete`. The capability runs `PickerFieldLink` (`write()` in the body and from a deferred render effect, `sync()` in an effect) and the parts read the instance from `PickerContext`. The single Control is the kind's segment-field Root with `getPickerFieldProps(instance)` (`follow` turns the helper's object into getters) under the author's props, its element handed to `api.setControl` and its `onKeyDown` sent to `api.controlKeyDown`; the range's Control, Separator, Clear, Preset and validity input are `usePart`, its Inputs the field Root with `getPickerFieldProps(instance, type)` in a muted Field context (`createMutedFieldContext`) and no Labelable context, registering their controller with `api.registerInput`. The Trigger, Positioner and Popup wrap Popover's parts with `getPickerTriggerProps`, `getPickerAnchor` and `getPickerPopupProps` (the Popup's `onKeyDown` goes to `api.popupKeyDown`); the Calendar is the calendar Root of the unit and mode (`CalendarRootImpl`) with `getPickerCalendarProps` under the author's props, with no Field and no Labelable context. `src/date-picker/DatePickerRootTypes.ts` holds the Props and event types.
- MonthCalendar, MonthRangeCalendar, YearCalendar, YearRangeCalendar, MonthField, YearField, MonthPicker, MonthRangePicker, YearPicker and YearRangePicker (new, not in upstream; spec `docs/design/log/month-year-picker.md`, decision 70), with Calendar's, RangeCalendar's, DatePicker's and DateRangePicker's view props: the four calendar Roots are `createCalendarRoot(monthCalendarPrimitive | monthRangeCalendarPrimitive | yearCalendarPrimitive | yearRangeCalendarPrimitive)` (BN-498 and BN-499, see Calendar above); the pickers' Calendar part renders the kind's Root through `CalendarRootImpl(props, mode, { unit, componentName })` (`as-built/502-solid.md`, `503-solid.md`). `Calendar.getMonthOptions` and `getYearOptions` are core's functions. MonthField and YearField are `createSegmentFieldRoot(monthFieldPrimitive | yearFieldPrimitive)` over the shared parts (BN-496), each Root running `useControlledCheck` (the warning for a `value` without `onValueChange`) and taking its own predicate (`isMonthUnavailable`, `isYearUnavailable`); the pickers render the kind's Root through `DateFieldRootImpl(props, 'month' | 'year')`, with the unit's predicate passed as `isDateUnavailable`. MonthPicker, MonthRangePicker, YearPicker and YearRangePicker are `createPickerRoot(<kind>Primitive)` over DatePicker's and DateRangePicker's parts (BN-502 and BN-503); the primitive reads a value, warns about a value of another unit, takes the initial, open and follow pages, holds the visible year and the view and resets the view after the popup closes, and the parts pick the field kind and the labels by the unit.
- Tree and TreeSelect (new, not in upstream; spec `docs/design/log/tree.md`; BN-519): Tree is `createParts(treePrimitive, treeTags, treeRoot, direction)`. `treeRoot` makes `TreeFieldLink` (written in the body and from a render effect, synced in an effect that also runs `controller.syncForm` and the name check), shares the instance's Virtualizer registry with a `Virtualizer` among the children (`treeHostOf`, `useTreeRows`) and renders the `status` part, the validation input and the hidden inputs after the element. An Item makes its `key`, provides its `TreeItemRow` (key, value, depth from the enclosing Item, `active`, content id) as an accessor, and the parts inside take it as their `row`. Each `Tree.Group` is an instance of `treeGroupPrimitive` (Collapsible's runtime, as an Accordion item) and registers with the tree while it is rendered; the copy of Collapsible's panel code is gone. `TreeSelect.Root` (BN-520) is `createPickerRoot(treeSelectPrimitive, { capability, provider, modal: true, direction: true })`: a Popover Root around the primitive's Root, which provides its instance as TreeSelect's and as Tree's (so Item, Group and the parts inside an Item are Tree's). The Field side and the hidden inputs are `useTreeForm` (`internals/tree-form.tsx`, shared with Cascader); the Trigger is `PopoverTrigger` over `getTreeSelectTriggerAttrs` with the author's `onKeyDown` before `api.triggerKeyDown`, the Popup `PopoverPopup` over `getTreeSelectPopupAttrs`, `TreeSelect.Tree` is the `tree` slot with the Virtualizer host and `treeStatus` after it, and Value, Icon, Clear, Input, Empty and Status are `usePart`. A function child of `TreeSelect.Value` is called with the value. `test/tree-idioms.test.tsx` and `test/tree-select-idioms.test.tsx` are the idiom audits; `docs/design/log/as-built/519-solid.md` and `520-solid.md`.
- GridList (new, not in upstream; spec `docs/design/log/grid-list.md`; BN-518): the ten parts on dom's `gridListPrimitive`. The Root is `createParts(gridListPrimitive, gridListTags, gridListRoot, direction)`: its capability shares the instance's Virtualizer registry with a `Virtualizer` among the children (the host state from `items`, `layout` and `columns`) and renders the `status` part after the element. An Item makes its `key` and provides its row (key, value, `disabled`, `selectable`) as an accessor; ItemContent, ItemText, ItemDescription, ItemIndicator and ItemHandle take it as their `row`, a Group provides its key to its GroupLabel. ItemIndicator stays mounted through its exit (`useMountTransition`). The root slot's keys wait for the delegated handlers of the row's widgets (`keydownDeferral` lists `grid-list`, `tree`, `json-tree-view` as it does `listbox`). `test/grid-list-idioms.test.tsx` is the idiom audit; `docs/design/log/as-built/518-solid.md`.
- EmojiPicker (new, not in upstream): the seventeen parts on dom's `emojiPickerPrimitive`. The Root is `createParts(emojiPickerPrimitive, emojiPickerTags, emojiPickerRoot, direction)`: its capability is `formControl` (the hidden input of a `selectable` picker) plus the `status` part after the element. `List` reads `getEmojiPickerView` through `useSelect` and renders the groups of the window, or calls a function child with `{ groups, count }`; `Group`, `GroupLabel`, `Row` and `Item` take the `group`, `row` and `cell` model objects as props and render their default content when they have no children. `test/emoji-picker-idioms.test.tsx` is the idiom audit.
- TimePicker and TimeRangePicker (new, not in upstream): `createPickerRoot(timePickerPrimitive | timeRangePickerPrimitive)` over DatePicker's and DateRangePicker's parts, the Control or Inputs a TimeField, and the time picker's own `List`, `Columns`, `Column`, `ColumnLabel` and `Option` (`src/time-picker/TimePickerParts.tsx`). `List` and `Column` read their view through `useSelect` and render an `Option` per time, or call a function child with `{ options, empty }`; `Columns` renders a `Column` per segment of the field when it has no children.
- Sidebar (new, not in upstream; spec: the decision of the sidebar research note): `createParts` over dom's `sidebarPrimitive`, `sidebarGroupPrimitive` and `sidebarMenuItemPrimitive` (`src/sidebar/SidebarParts.tsx`). The Root's capability renders the local-storage prehydration script after its children while hydrating, with the `CSPProvider`'s nonce; a Group and a MenuItem make their instance with the sidebar's.
- Lightbox (new, not in upstream; spec: the decision of the lightbox research note): `popupParts` over dom's `lightboxPrimitive` (`src/lightbox/index.parts.tsx`). The Viewport renders its function child `(item, index)` once per index the primitive keeps rendered; the Value renders "2 of 5" when it has no children.
- Availability Grid (new, not in upstream): `createParts` over dom's `availabilityGridPrimitive` (`src/availability-grid/`). The Grid calls its function child with the layout and ActiveCell with the slot shown; DayHeader and TimeHeader render their children in a `<button>`, and the Root renders the hidden input and the status region after its children.
- Calendar Heatmap (new, not in upstream; spec: the decision of the calendar heatmap research note): `createParts` over dom's `calendarHeatmapPrimitive` (`src/calendar-heatmap/index.parts.tsx`). The Grid calls its function child with the layout and ActiveDay with the day it shows; a MonthHeader, WeekdayHeader and LegendItem without children render their default text.
- Prompt Input (new, not in upstream; spec: the decision of the prompt input research note): `createParts` over dom's `promptInputPrimitive` and `promptInputInputPrimitive` (`src/prompt-input/`). The Root renders the status region after its children, the Input the key description after the textarea, and the Submit drops an authored `type`.
- Inline Completion (new, not in upstream): `createParts` over dom's `inlineCompletionPrimitive` and `inlineCompletionInputPrimitive` (`src/inline-completion/`). The Root renders the status region after its children, the Input the key description after the field, and a `PromptInput.Input` inside the Root takes its suggestions.
- Image Compare (new, not in upstream; spec: the decision of the image compare research note): `createParts` over dom's `imageComparePrimitive` with the text direction as an extra option (`src/image-compare/`). The Handle renders its `<input type="range">` after its children and moves its `aria-*` names, `getAriaValueText`, `inputRef` and `tabIndex` onto it.
- Alphabet Index (new, not in upstream; spec: the neutral suite `tests/ui/src/alphabet-index/`): `createParts` over dom's `alphabetIndexPrimitive`, with the Bubble's letter as its default content (`src/alphabet-index/`).

- Voice Recorder (new, not in upstream; spec: the neutral suite `tests/ui/src/voice-recorder/`): `createParts` over dom's `voiceRecorderPrimitive` with the Time's texts and the Waveform's bars rendered by the adapter (`src/voice-recorder/`).

- Payment Card (new, not in upstream; spec: the neutral suite `tests/ui/src/payment-card/`): `createParts` over dom's `paymentCardPrimitive` (Root, Brand) and one primitive for each of Number, Expiry and Cvc, each its Field's control (`src/payment-card/`).
- Bottom Navigation (new, not in upstream; spec: the neutral suite `tests/ui/src/bottom-navigation/`): `createParts` over dom's `bottomNavigationPrimitive` (Root, List) and `bottomNavigationItemPrimitive` (Item, Link, Icon, Label, Badge: each Item its own instance) (`src/bottom-navigation/`). Nothing is added in the adapter: the Item finds its Root through the DOM, and the arrow keys read the computed direction.
- Citation (new, not in upstream; spec: the neutral suite `tests/ui/src/citation/`): `anchoredPopupParts` over dom's `citationPrimitive` (`src/citation/`). The Trigger picks a button or a `span`, and a BackLink reads the source of its ListItem.

- Search Highlight (new, not in upstream): `createParts` over dom's `searchHighlightPrimitive` (`src/search-highlight/`). Search renders `SearchField.Root` over the query, and the Root hides the Field, Form and Fieldset around it.
- Loading Overlay (new, not in upstream): `createParts` over dom's `loadingOverlayPrimitive` (`src/loading-overlay/`). The Root renders the status region after its children.
- Header (new, not in upstream): `createParts` over dom's `headerPrimitive` (Root) and `headerRowPrimitive` (Row: each its own instance) (`src/header/`). The Root renders `HEADER_CSS` before its element; the Root finds its Rows through the DOM.
- Drill-down Menu (new, not in upstream): `createParts` over dom's `drillDownMenuPrimitive` (Root, Viewport) and `drillDownMenuLevelPrimitive` (Level, Back, Title, List, Item, Link, Trigger: each Level its own instance, given the Root's) (`src/drill-down-menu/`).

- Log (new, not in upstream): `createParts` over dom's `logPrimitive` (`src/log/`). The Viewport renders the prehydration script after itself with `renderBeforeHydration`, each Item has a key of its own, JumpToEnd without children renders `logJumpLabel`, and the Status takes no children, since the primitive writes them.
- Wheel Picker (new, not in upstream; spec: the primitive of `@hamur/ui-dom/wheel-picker`): `createParts` over dom's `wheelPickerPrimitive` (Root, ColumnLabel, Indicator) and `wheelPickerColumnPrimitive` (Column, Item) (`src/wheel-picker/`). The Column's children are a function called for each of `items`.

- Message Thread (new, not in upstream): `createParts` over dom's `messageThreadPrimitive`, `messageThreadMessagePrimitive` and `messageThreadBranchesPrimitive` (`src/message-thread/`), a Message and a Branches each their own instance. The Viewport renders the prehydration script after itself with `renderBeforeHydration`.
- Link Card (new, not in upstream; spec: the primitive of `@hamur/ui-dom/link-card`): `createParts` over dom's `linkCardPrimitive` (Root, Link) (`src/link-card/`). The deferral of a slot's held events knows `auxclick`, and runs a held press in the Root's own delegated handler (`replaces`), before the ancestors'.
- List Detail (new, not in upstream; spec: the primitive of `@hamur/ui-dom/list-detail`): `createParts` over dom's `listDetailPrimitive` (Root, List, Item, Detail, Title, Back, Empty) (`src/list-detail/`), with no renderer option.
- Phone Input (new, not in upstream; spec: the decision of the phone input research note): `anchoredPopupParts` over dom's `phoneInputPrimitive`, with the Root's group element and the Field side (`insideControl('valueInput')`) rendered inside the popup root (`src/phone-input/`). The picker's parts are the Combobox's.
- DataTable (new, not in upstream; spec `docs/design/log/data-table.md`; on the primitive since BN-522, `docs/design/log/as-built/522-solid.md`): the Root is `createParts(dataTablePrimitive, dataTableTags, dataTableRoot, direction)` and every other part is `usePart`. `dataTableRoot` shares the instance's Virtualizer registry with a `Virtualizer` among the children (`layout: 'table'`, the host state from `rows`), renders the `status` part after the table and runs `api.sync()` in an effect of the value, the sort, the revision and the options. A section provides its section; a Row makes a key and provides a memo of its `DataTableRowPart` (value, `disabled`, `selectable`, index and a Virtualizer row's column range) to its cells, joins a Virtualizer row's element props (a live `merge` source, its measuring ref and style) with its own, and the ColumnHeader provides `{ key, column }` to its SortTrigger and SortIndicator. A RowCheckbox and the SelectAllCheckbox provide a `DataTableCheckboxPart` to the CheckboxIndicator, which stays mounted through its exit. Ids of the Caption and the RowHeader are set on the server. `test/data-table-idioms.test.tsx` is the idiom audit.
- Treegrid (new, not in upstream; spec `docs/design/log/treegrid-research.md`): the Root is `createParts(treegridPrimitive, treegridTags, treegridRoot, direction)` and every other part is `usePart`, as DataTable's. `treegridRoot` shares the instance's Virtualizer registry with a `Virtualizer` among the children (`layout: 'table'`, the host state from the visible rows `useTreegridRows` reads through `useDerived`), renders the `status` part after the table and runs `api.sync()` in an effect of the value, the sort, the expanded rows, the revision and the options. The Body calls a function child `(row, index)` once per visible row through a keyed `For` (the key is `itemToStringValue` of the item, else the value or index); the row it passes is a live view of the current `TreeRow`. A Row makes a key and provides a memo of its `TreegridRowPart` (the `row` prop, index and a Virtualizer row's column range) to its cells; the ColumnHeader provides `{ key, column }` to its SortTrigger and SortIndicator; a RowCheckbox and the SelectAllCheckbox provide a `TreegridCheckboxPart` to the CheckboxIndicator, which stays mounted through its exit. Its tests are the neutral suite in `tests/ui/src/treegrid/`.
- Stepper (new, not in upstream; spec `docs/design/log/stepper.md`; parts only since BN-532): `createParts(stepperPrimitive, stepperTags, stepperRoot, extra)`, `extra` giving the Form's `formRef`. The Root's capability writes the direction on the roving root (`setRtl`, in the body and from a render effect) and runs `instance.api.sync()` (the uncontrolled fallback, focus after a move, the development checks) in an effect of `pattern`, `getStepHref`, `value` and the primitive's `version` and value; the `status` part is the Root's next sibling. An Item provides a memo of its `{ value, disabled, optional }` through `StepperItemContext`, and its parts (`useItemPart` in `context.ts`) get it as the internal `item` prop with a key of their own (`createUniqueId`) and, for the Trigger, Title, Description and Panel, a generated id. The Trigger switches between the `trigger` and `link` slots when the Root's `getStepHref` or pattern changes. The Title adds the `titleState` part after its children, the Indicator defaults to the step's position and Value to `getStepperValueValues`, all through `useDerived`. The Root wraps the api's `attach*` members so the first registrations and every unregistration run in one `instance.batch` (a microtask later), as React's commit batches them: the controller seeds the completed steps once, at the first read, and each registration notifies every part. A Panel's `data-starting-style` and `data-ending-style` are the primitive's presence; its state has no `transitionStatus`: see `docs/design/log/as-built/532-solid.md`.
- TagsInput and TagGroup (new, not in upstream; spec `docs/design/log/tags-input.md`; parts only since BN-512, `docs/design/log/as-built/512-solid.md`): `createParts(tagGroupPrimitive, tagGroupTags, status, extra)` and `createParts(tagsInputPrimitive, tagsInputTags, tagsInputField, extra)`; `extra` gives the text direction (and Tags Input's `flush`, `fn(); flush()`, so an edit focuses the TagEditInput the flush rendered). The status region is the Root's next sibling (the capability's `after`). Tags Input's capability writes the Field through dom's `TagsInputFieldLink` (written in render, synced from an effect) and renders the validation input and one hidden input per tag as the Root's last children. A Tag (`TagListTag`, `internals/tag-list.tsx`) makes a unique `key` and provides its `TagPartTag` through a context; `TagContent`, `TagText`, `TagRemove` and `TagEditInput` (`TagListPart`) read it and pass it to their slot as the internal `tag` prop, each with a key of its own. TagText renders `String(value)` without children. The Input renders the count right after itself and restores the DOM text after `input`, `paste`, `drop` and `compositionend` in a microtask, as a controlled input. dom's part check runs a task after the commit that mounted the parts, so a warning about the tags (order, a missing TagContent) is a task later than before.
- Editable (BN-507, parts only; spec `docs/design/log/editable.md`): Root is `createParts(editablePrimitive, editableTags, editableField, extra).Root`. The `editableField` capability gives dom's `EditableFieldLink` the Field, Form and labelable contexts (`write` in the body and from the compute of a render effect, `sync` from an effect, over an untracked view of the Field: the controller reads it from effect callbacks), renders the `hiddenInput` (its element is the Field's `validation.inputRef`) and the `nameInput` as the Root's last children, made once and untracked, and the `status` region as its next sibling. A function child of the Root gets the part's state. `extra` gives the `flush` option: Solid's `flush()`, the instance's `settle()`, `flush()` again, so a controlled `inputValue` that came back through the options is in the Input before the controller focuses and selects it. Preview and Input are `usePart` over their slots with the labelable id (`useLabelableId`) and the text; the Input drops `value`, `defaultValue` and `name` with the dev warning, finds a `render` that makes a `<textarea>` from its ref (`multiline`, so it has no `type`) and puts its text back after an `input` event the app refused or rewrote. The three triggers are `EditableTrigger(slot, props)` over the Root's instance, or over a detached instance with `outside: true` that warns. Preview, Input, the triggers and `nameInput` are `instant` slots: the Preview and the Input are never in the document together. The Root context, `EditableController` wiring and the version signal of the old Root are gone; the public parts, props and data attributes are unchanged.
- Select (BN-242, parts only since BN-489): Root is `popupParts(selectPrimitive, selectTags, 'Select', undefined, selectRoot).Root`; the root capability writes the Field link (`SelectFieldLink`), renders the hidden inputs (`inputRef`, autofill, a native form) and shares the Virtualizer registry with a `Virtualizer` in the list. Every other part is the generic popup part or `usePart` over the Select's slots; a Positioner needs no Portal (`portalOptional`), as React's. A function child of `Select.Value` is called with the value (upstream's `(value) => ReactNode`); a label or placeholder that is a function is called to make its nodes. `Select.Separator` is the standalone `ListboxSeparator` (`role="presentation"`, no Root needed), as react-next's. The root's children are a memo of the root capability's providers (the function it returns is their accessor, not a render function: calling it untracked stops the Portal's outside guards from being inserted in a bundled build), and its `after()` (the hidden inputs) is a memo of its own. A popup's, and a Listbox root's, key handling waits for the delegated handlers of its content (a Listbox item's `onKeyDown` can prevent Enter), and the popup's wait runs only when a delegated `keydown` handler sits between the target and the popup. `Select.Item` and `Listbox.Item` read the Virtualizer row's `elementProps` in `untrack` and merge the author's props as they are, so their `onKeyDown` stays the author's. The hidden input listens to `input` natively, because Solid's delegated handlers skip a disabled element and a refused autofill must still be put back. A Select inside a Popover's popup joins the Popover's floating tree. `test/select-idioms.test.tsx` is the idiom audit. Upstream tests that portal React nodes, render on the server, read `fireEvent`'s return value, fire blurs without awaiting, read a store change synchronously after a plain helper, or depend on a ref callback that a re-render replaces are named divergences (`selectDivergences`); the open ones are in `docs/design/log/as-built/489-solid.md`. A Select in a Popover's popup that opens with `alignItemWithTrigger` closes when focus returns to its trigger (core's `closeOnFocus`), as React's.
- Popup DOM order and timing (Chromium parity, #246 #241 #222): a focus manager's inside guards are made as DOM next to two empty text markers around the popup, not as `Show`s (both appearing at once made Solid's list reconciliation take the popup out of the document, and the browser drops a hidden scroller's offset then, so a reopened Select list started at the top). A trigger's guard goes after a portal node in the same parent only when the popup was open before the guards. A portal declared inside its own container moves to the container's end at its first settle, as upstream's node is added after the tree (a Toast viewport after the demo's buttons). The initial focus runs one microtask after the effect, so it is queued after the list navigation's `preventScroll` focus, as upstream. Guards write their visually hidden style through `cssText`, which the browser serializes as React's property writes (`border: 0px`). `PreviewCard.Positioner` applies its style a property at a time, so the viewport's `--positioner-width`/`-height` stay.

## Old paths removed (BN-453)

The defaults read from core's spec are literals since core's `spec` is gone. The internals no part imported are deleted: `internals/animations.ts`, `internals/popups/{FloatingFocusManager.tsx,PopupViewport.tsx,delayGroup.ts,interactions.ts,listNavigation.ts}` and `scroll-area/style.ts`. `internals/popups/{popups.ts,positioning.ts,popupStore.ts}` are deleted too (BN-641).

## Popup glue removed (BN-641)

Every popup part renders on `src/internals/primitive-popup.tsx`, so `internals/popups/popups.ts`, `internals/popups/positioning.ts` and `internals/popups/popupStore.ts` are deleted. What parts still read from them moved: `PopupBubblingContext`, `createPopupBubbling` and `usePortalBubbling` to `internals/popups/bubbling.ts`, `useOpenChangeComplete` to `internals/popups/valuePopup.ts` (its one user, `useMountTransition`), and the positioner prop types (`AnchorPositioningProps`, `AnchorProp`) to `internals/popups/positionerProps.ts`. `ValuePopupStore` and `useAnchoredScrollLock`, which no part used, went with them. The rest of `internals/popups` (the portal, the focus guards, the floating tree, the effects and the part helpers) is the primitive renderer's own and stays (`docs/design/log/as-built/641.md`).

## Announcement Banner

`import { AnnouncementBanner } from '@hamur/ui-solid/announcement-banner'`: `Root`, `Region`, `Item`, `Close` and `Status`.

```tsx
<AnnouncementBanner.Root items={[{ value: 'outage', priority: 1 }, { value: 'release' }]}>
  <AnnouncementBanner.Status />
  <AnnouncementBanner.Region>
    <AnnouncementBanner.Item value="outage">
      Uploads are failing. <AnnouncementBanner.Close />
    </AnnouncementBanner.Item>
    <AnnouncementBanner.Item value="release">
      Version 4 is out. <AnnouncementBanner.Close />
    </AnnouncementBanner.Item>
  </AnnouncementBanner.Region>
</AnnouncementBanner.Root>
```

`items` is the queue (`AnnouncementBannerMessage`), `{ value, priority?, announcement?, dismissible? }`; the Root shows the one with the highest priority that is not dismissed. It is a `region`, not the `banner` landmark. `dismissed`, `defaultDismissed`, `storageKey`, `storage`, `finalFocus`, `labels` and `actionsRef` are the Root's too. `readAnnouncementBannerStorage(cookieHeader, key)` reads the dismissed values of `storage="cookie"` on a server. With `storage="local"` the Root renders an inline script as its last child in server HTML, with the nonce of the CSP provider, so a dismissed message is not painted.

## Sticky

`import { Sticky } from '@hamur/ui-solid/sticky'`: one part, a `<div>`; `render` gives another element.

The app's CSS pins the element; the component reports `data-stuck`, stacks the layers of one scroll
container through `--sticky-offset`, and writes the container's scroll padding.

```css
[data-slot='sticky'] {
  position: sticky;
  top: var(--sticky-offset, 0px);
}
[data-slot='sticky'][data-side='bottom'] {
  top: auto;
  bottom: var(--sticky-offset, 0px);
}
```

The part renders one `<style>` with the CSP provider's nonce. With `disableStyleElements`, put its rules
in the app's stylesheet:

```css
[data-sticky-scroller] {
  --sticky-focus-scroll-padding: initial;
}
[data-sticky-scroller='0']:has([data-sticky-layer='0']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller='1']:has([data-sticky-layer='1']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller='2']:has([data-sticky-layer='2']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller='3']:has([data-sticky-layer='3']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller]:not([data-sticky-scroller='']):has([data-base-ui-portal]:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
```

## Table of Contents

`import { TableOfContents } from '@hamur/ui-solid/table-of-contents'`: `Root`, `List`, `Item` and `Link`; the Root takes `value`, `defaultValue`, `onValueChange`, `focusTarget` and `labels`.

```tsx
<TableOfContents.Root>
  <TableOfContents.List>
    <TableOfContents.Item>
      <TableOfContents.Link href="#install">Install</TableOfContents.Link>
      <TableOfContents.List>
        <TableOfContents.Item>
          <TableOfContents.Link href="#options">Options</TableOfContents.Link>
        </TableOfContents.Item>
      </TableOfContents.List>
    </TableOfContents.Item>
  </TableOfContents.List>
</TableOfContents.Root>
```

The Root is a `<nav>` named "On this page" (`labels`, `aria-label` or `aria-labelledby` replace it);
the current Link has `aria-current="location"`, and it and its Item have `data-active`. The browser
follows a Link, so the page scrolls as its CSS says (`scroll-behavior`, `scroll-padding-top`,
`scroll-margin-top`); a Root that scrolls itself needs `overflow-y: auto` or `scroll`.

## Header

`import { Header } from '@hamur/ui-solid/header'`: `Header.Root`, a `<header>`, and `Header.Row`, a
`<div>` with a `scrollPolicy` of `sticky`, `static`, `hide` or `compact`; `render` gives another
element.

The app's CSS pins the Root and moves the Rows; put the background on the Rows, since the Root keeps
its expanded height while a Row is compact. `data-hidden` means a Row is moved out but still focusable,
never `inert`.

```css
[data-slot='header'] {
  position: sticky;
  top: calc(var(--sticky-offset, 0px) - var(--header-static-height, 0px));
  z-index: 1;
  min-block-size: var(--header-expanded-height, 0px);
  pointer-events: none;
}
[data-slot='header-row'] {
  position: relative;
  pointer-events: auto;
  background: Canvas;
}
[data-slot='header-row']:not([data-scroll-policy='hide']) {
  z-index: 1;
}
[data-slot='header-row'][data-shifted] {
  translate: 0 calc(-1 * var(--header-row-shift));
}
@media (prefers-reduced-motion: no-preference) {
  [data-slot='header-row'] {
    transition: translate 0.3s;
  }
}
```

The Root renders one `<style>` with the CSP provider's nonce, holding Sticky's rules. With
`disableStyleElements`, put those (see Sticky) and these in the app's stylesheet:

```css
[data-slot='header']:focus-within:not(:active) [data-scroll-policy][data-shifted] {
  translate: none !important;
  transition: none !important;
}
[data-slot='header']:not(:active):has([data-scroll-policy='static']:focus-within) {
  --header-static-height: 0px !important;
}
```

## Repeater

`import { Repeater } from '@hamur/ui-solid/repeater'`: `Repeater.Root`, `.List`, `.Item`, `.Add`,
`.Remove`, `.Handle`, `.MoveButton` and `.Undo`. The List's children are a function of the item and
its row; both follow the row when its item is replaced.

An array value of rows that the user adds, removes and moves. Fields inside an Item are ordinary
fields, named by the row (`name="lines"` gives `lines.0.price`), so what was typed in a row stays
with it when rows move. `getItemKey` keys a row (by default a string or number item, else its
`id`), `createItem` makes the item Add appends, `min` and `max` bound the count, and `actionsRef`
has `add`, `remove`, `move` and `undo`. A removed row stays in the page, hidden, while Undo can
bring it back: until another change of the rows, a submit or a reset. The status region announces
each change and `labels` replaces its texts.

The component writes no style of its own. A removed row has `hidden`, which a `display` of yours would override, and the moving row is the app's to draw:

```css
[data-slot='repeater-item'][hidden] {
  display: none;
}
[data-slot='repeater-item'] {
  translate: var(--sortable-item-translate-x, 0) var(--sortable-item-translate-y, 0);
}
```

## Search Highlight

`import { SearchHighlight } from '@hamur/ui-solid/search-highlight'`: `SearchHighlight.Root` around
`.Search` (a Search Field whose value is the query: put its Input, Icon and Clear inside), `.Content`
(the region that is searched), `.Count`, `.Previous` and `.Next`.

Matches are painted with the CSS Custom Highlight API, so the elements in the Content are not changed.
Enter goes to the next match and Shift+Enter to the previous one; a step scrolls the match into view
and opens a closed `<details>` or `hidden="until-found"` element around it. The Root's last child is a
status region that announces the number of matches. A Field, Form or Fieldset has no effect on
the search, and still has its own fields in the Content. An element with `data-search-highlight-ignore` is not searched.

The page styles the two highlights:

```css
::highlight(search-highlight) {
  background-color: #fde68a;
  color: black;
}
::highlight(search-highlight-current) {
  background-color: #f97316;
  color: black;
}
```

## Section Nav

Links to the sections of one place, with the current one marked: `Root`, `List`, `Item`, `Link` and
`Indicator`. Name the Root with `aria-label` or `aria-labelledby`; it has no default name.

```ts
import { SectionNav } from '@hamur/ui-solid/section-nav'
```

```tsx
<SectionNav.Root aria-label="Repository">
  <SectionNav.List>
    <SectionNav.Item>
      <SectionNav.Link href="/code" active>
        Code
      </SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Item>
      <SectionNav.Link href="/issues">Issues</SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Indicator renderBeforeHydration />
  </SectionNav.List>
</SectionNav.Root>
```

The Root takes `navigationKeys` (Left, Right, Home and End between the Links, on by default; every Link
stays a tab stop) and `scrollActiveIntoView` (on by default, for a List with `overflow-x: auto`). The
List gets `data-overflow-x-start` and `data-overflow-x-end` while it scrolls. Put the Indicator last in
the List, give the List a `position`, and place the Indicator with `--active-link-left` and
`--active-link-width`; `data-resizing` says to drop its transition for that frame.

For a More menu, give Overflow List's Root the List's element and its Items the Items' elements, pin
the active Item, and put the More trigger in an `li` before the Indicator. That `li` is Overflow List's
Indicator, which holds the trigger; Section Nav's Indicator marks the current link.

## Loading Overlay

`import { LoadingOverlay } from '@hamur/ui-solid/loading-overlay'`: `LoadingOverlay.Root`, `.Content`
and `.Overlay`, each a `<div>`; `render` gives another element.

Once `loading` has lasted `delay` (200 ms) the Overlay is rendered and the Content is `inert`, for at
least `minDuration` (500 ms). Focus inside the Content moves to the Root and returns afterwards
(`finalFocus`). The Root's last child is a status region that announces `labels.loading` and
`labels.loaded`; nothing rendered inside the Content while it is blocked is announced.

The component writes no layout style, so the app positions the two:

```css
[data-slot='loading-overlay'] {
  position: relative;
}
[data-slot='loading-overlay-overlay'] {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(255 255 255 / 70%);
}
```

## Save Bar

`import { SaveBar } from '@hamur/ui-solid/save-bar'`: `SaveBar.Root`, `.Bar`, `.Status`, `.Save` and
`.Discard`. The Root renders no element; give it the forms to track in `forms`. Render the Status
beside the Bar, never inside it, and give it no content. Position the Bar in your CSS and hide it
with `[data-hidden]`. `actionsRef` gives `save`, `discard`, `check`, `commit` and `isDirty`.

## Reasoning Disclosure

`import { ReasoningDisclosure } from '@hamur/ui-solid/reasoning-disclosure'`: `ReasoningDisclosure.Root`, `.Trigger`, `.Time`, `.Panel`, `.Viewport` and `.Status`, over dom's
`reasoningDisclosurePrimitive`. A block for the output of a run, such as the reasoning of an assistant
or a tool call.

The app gives `status` (`running`, `done` or `error`). The block opens while the run goes on and closes
`closeDelay` after it is done, unless the reader has opened, closed or used it. Time says how long the
run has taken (`duration` for a stored message), the Viewport stays at its end while running, and the
Status says once that the run ended; place it outside the Trigger and the Panel, and leave it out
inside a Log.

## Rolling Number

`import { RollingNumber } from '@hamur/ui-solid/rolling-number'`: one part, a `<span>`; `render` gives
another element. It takes no children.

The digits that differ roll when `value` changes, up when it grows and down when it shrinks
(`trend`); `animated={false}` or reduced motion swaps them at once. A visually hidden copy holds the
newest value as text for screen readers and copying; the drawn digits are `aria-hidden`. `announce`
says a new value once it has been still for `announceDelay` (1000 ms). `format` takes
`Intl.NumberFormat` options. A server-rendered app passes `locale`, else the number is formatted in
`en-US` until the page has hydrated. A formatted text with bidi controls or right-to-left letters
is drawn as one text and does not roll.

The component moves nothing by itself; the app's CSS does. This rolls the digits:

```css
[data-slot='rolling-number'] {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
[data-slot='rolling-number-glyph'] {
  transition:
    translate 300ms,
    opacity 300ms;
}
[data-slot='rolling-number-glyph']:is([data-starting-style], [data-ending-style]) {
  opacity: 0;
}
[data-direction='up'] [data-starting-style] {
  translate: 0 1em;
}
[data-direction='up'] [data-ending-style] {
  translate: 0 -1em;
}
[data-direction='down'] [data-starting-style] {
  translate: 0 -1em;
}
[data-direction='down'] [data-ending-style] {
  translate: 0 1em;
}
```

## Camera Capture

`import { CameraCapture } from '@hamur/ui-solid/camera-capture'`: `CameraCapture.Root`, `.Video`, `.Preview`, `.StartTrigger`, `.CaptureTrigger`,
`.RetakeTrigger`, `.ConfirmTrigger`, `.StopTrigger`, `.DeviceSelect` and `.ErrorMessage`.

```tsx
<CameraCapture.Root onCapture={(file) => upload(file)}>
  <CameraCapture.Video />
  <CameraCapture.Preview />
  <CameraCapture.ErrorMessage />
  <CameraCapture.StartTrigger>Start camera</CameraCapture.StartTrigger>
  <CameraCapture.CaptureTrigger>Take photo</CameraCapture.CaptureTrigger>
  <CameraCapture.RetakeTrigger>Retake</CameraCapture.RetakeTrigger>
  <CameraCapture.ConfirmTrigger>Use photo</CameraCapture.ConfirmTrigger>
  <CameraCapture.StopTrigger>Stop</CameraCapture.StopTrigger>
  <CameraCapture.DeviceSelect />
</CameraCapture.Root>
```

The camera is requested on a press of the StartTrigger (or with `autoStart`), never while rendering,
and it is let go on Stop, on Confirm, on `disabled`, on unmount, on `pagehide` and when the Root is no
longer displayed. ConfirmTrigger hands the photo to `onCapture` as a `File`. A camera can be refused or
missing, so offer a file input beside it (File Upload takes the photo through `actionsRef.add(files)`).
It needs a secure context (HTTPS or localhost).

```css
[data-slot='camera-capture-video'],
[data-slot='camera-capture-preview'] {
  width: 100%;
  aspect-ratio: var(--camera-capture-aspect-ratio, 4 / 3);
  object-fit: cover;
}
```

## Stories

`import { Stories } from '@hamur/ui-solid/stories'`: `Stories.Root`, `.Progress`,
`.ProgressSegment`, `.AutoplayControl`, `.MuteButton`, `.Viewport`, `.Item`, `.Previous` and `.Next`.

One group of timed stories, of which the current one is shown. An item follows its `video` or
`audio`, or lasts `duration` milliseconds. A press on the Viewport or a zone, focus in the Viewport,
loading, a hidden page and a Root off the screen hold it; the AutoplayControl, keyboard focus and
reduced motion stop it. Render the AutoplayControl first. The current ProgressSegment carries
`--stories-progress` (0 to 1), which the server does not write, so read it as
`var(--stories-progress, 0)`.

```css
[data-slot='stories-progress-segment']::after {
  content: '';
  display: block;
  height: 100%;
  transform: scaleX(var(--stories-progress, 0));
  transform-origin: left;
}

[data-slot='stories-progress-segment'][data-complete]::after {
  transform: none;
}
```

## Swipe Actions

`import { SwipeActions } from '@hamur/ui-solid/swipe-actions'`. `openSide`, `onOpenSideChange` and
`actionsRef` (`{ current }`) are on the Root.

Not in upstream. A row whose Content swipes sideways over the actions of its two sides: `Root`,
`Content`, `Actions` (`side`, `end` by default), `Action` (`fullSwipe`, `closeOnClick`) and
`Trigger`, the button that opens a side for those who do not swipe. Place the Trigger inside the
Content. The Root writes `--swipe-actions-offset`, `--swipe-actions-size` and
`--swipe-actions-progress`; your CSS moves the Content:

```css
[data-slot='swipe-actions'] {
  position: relative;
  overflow: clip;
}
[data-slot='swipe-actions-content'] {
  position: relative;
  z-index: 1;
  background: Canvas;
  translate: var(--swipe-actions-offset, 0) 0;
  transition: translate 200ms;
}
[data-slot='swipe-actions-content'][data-swiping] {
  transition: none;
}
[data-slot='swipe-actions-actions'] {
  position: absolute;
  inset-block: 0;
}
[data-slot='swipe-actions-actions'][data-side='start'] {
  inset-inline-start: 0;
}
[data-slot='swipe-actions-actions'][data-side='end'] {
  inset-inline-end: 0;
}
```

## Animated Image

`animated-image` is not in upstream: an image that animates, with a control that stops it. `createParts` over dom's `animatedImagePrimitive`
(`src/animated-image/`). The Image renders a `<picture>` with the `<source>` around the `<img>` when
it has a `stillSrc`, and reads the element's `srcset` as the slot's `srcSet`. The PlayControl is
`withChildrenText`, so one with a visible text gets no generated `aria-label`.

## Zoomable View

`import { ZoomableView } from '@hamur/ui-solid/zoomable-view'`: `ZoomableView.Root`, `.Viewport`,
`.Content`, `.ZoomIn`, `.ZoomOut`, `.Reset`, `.Pan` (with a `direction`) and `.Value`. For a picture,
give the Content an `img` through `render`.

A picture or any box that is zoomed and panned in place: by wheel, pinch, double tap, drag, keys
and buttons. Fitted, the page keeps one finger, the plain wheel and the arrow keys. The Root's last
children are the hidden instructions of the Viewport and the status region that says the zoom after a
step. Every gesture has a key or a button, so render the Pan buttons where the content can be zoomed.

The component writes no layout style: the app sizes and clips the Viewport and transforms the
Content.

```css
[data-slot='zoomable-view-viewport'] {
  height: 20rem;
  overflow: hidden;
  display: grid;
  place-items: center;
}
[data-slot='zoomable-view-content'] {
  max-width: 100%;
  max-height: 100%;
  transform: translate(var(--zoomable-view-pan-x, 0), var(--zoomable-view-pan-y, 0))
    scale(var(--zoomable-view-zoom, 1));
}
```
