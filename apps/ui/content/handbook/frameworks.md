## The packages

| Framework | Package | Needs |
| --- | --- | --- |
| React | `@hamur/ui-react` | `react` and `react-dom` 19 |
| Vue | `@hamur/ui-vue` | `vue` 3.5 |
| Svelte | `@hamur/ui-svelte` | `svelte` 5.57 |
| Angular | `@hamur/ui-angular` | `@angular/core` 22.2, `rxjs` |
| Solid | `@hamur/ui-solid` | `solid-js` and `@solidjs/web` 2.0.4 |
| Web Components | `@hamur/ui-web` | nothing |

The behavior of a component is written once, outside any framework, in `@hamur/ui-core` and `@hamur/ui-dom`. The package of a framework renders the parts in that framework's own way. A component has the same parts, options, state attributes and keys in all of them, and they are released together at one version.

The framework menu of this site switches every example and every API table. [Compare](/compare) shows a component side by side in all of them.

## The same part, six ways

| Framework | Parts | A change |
| --- | --- | --- |
| React | `<Switch.Root>` | `onCheckedChange={(checked, details) => …}` |
| Vue | `<Switch.Root>` | `@checked-change="(checked, details) => …"` |
| Svelte | `<Switch.Root>` | `onCheckedChange={(checked, details) => …}` |
| Angular | `<span hamurSwitchRoot>` | `(checkedChange)="…"` with `$event.checked` and `$event.details` |
| Solid | `<Switch.Root>` | `onCheckedChange={(checked, details) => …}` |
| Web | `<hamur-switch>` | the `checkedchange` event, with `event.detail.value` and `event.detail.details` |

## In your framework

:::react
**Value.** A part is controlled when you pass its value (`checked`, `open`, `value`), and keeps its own with the `default` form (`defaultChecked`, `defaultOpen`, `defaultValue`).

**Class and style.** `className` and `style` also take a function of the part's state.

**Another element.** `render` takes an element or a function: `render={<a href="/docs" />}`.

**Refs.** `ref` gives the part's element.

**On the server.** The components render on the server and hydrate. Every part is marked `'use client'`, so a React Server Component can render one; a part that takes a function, such as a change callback, belongs in a client component of yours.
:::

:::vue
**Value.** A part is controlled when you pass its value on the first render, and keeps its own with the `default` form (`:default-checked`, `:default-open`). `v-model:checked` works on Switch and on a menu's checkbox items, and `v-model:open` on the popups. Elsewhere, pass the value and listen to its change.

**Names.** Options can be in kebab case in a template: `:side-offset="8"`. Changes are events: `@open-change`, `@value-change`.

**Class and style.** `class` is Vue's own. For a function of the part's state write `:className`, in camel case.

**Another element.** `render` takes a VNode or a function: `:render="h('a', { href: '/docs' })"`.

**Refs.** A template ref is the component's instance; its `$el` is the element.

**On the server.** The components render on the server and hydrate. [The Nuxt module](/integrations/nuxt) imports them for you.
:::

:::svelte
**Value.** A part is controlled when you pass its value on the first render, and keeps its own with the `default` form (`defaultChecked`, `defaultOpen`). There is no `bind:checked` or `bind:open`: set your state in the change callback, so a canceled change never reaches it.

**Class and style.** `class` and `style` also take a function of the part's state.

**Another element.** `render` is a snippet that gets `(props, state)` and spreads `props` on its element.

**Refs.** `bind:ref={element}` gives the part's element.

**On the server.** The components render on the server and hydrate.
:::

:::angular
**Parts.** A part is a directive on an element you write, so it adds no tag of its own. Import the component's array, such as `Switch`, into `imports`. A root without an element goes on `ng-container`, and a portal on `ng-template`.

**Value.** A part is controlled when you bind its value, and keeps its own with the `default` form (`[defaultChecked]`, `[defaultOpen]`). There is no `[(checked)]`: bind the value and listen to its output, so a canceled change never reaches your state.

**Class and style.** `class`, `[class.x]` and `[style.x]` work as always. `[className]` and `[styleFn]` take a function of the part's state.

**Another element.** Put the directive on the element you want. There is no `render`.

**Refs.** `#el` gives the element, and `#root="hamurSwitchRoot"` the directive.
:::

:::solid
**Value.** A part is controlled when you pass its value (`checked={on()}`), and keeps its own with the `default` form (`defaultChecked`, `defaultOpen`).

**Class and style.** `class` takes a string. `className` takes a function of the part's state, and so does `style`.

**Another element.** `render` takes a function: `render={(props) => <a {...props} href="/docs" />}`. There is no element form.

**State.** A value a function child or `render` gets is live: read it in JSX, not by destructuring.

**On the server.** The components render on the server and hydrate.
:::

:::web
**Elements.** `<hamur-switch>` is the root and `<hamur-switch-thumb>` a part. A part that is a native control wraps yours: `<hamur-dialog-trigger><button>Open</button></hamur-dialog-trigger>`.

**Options.** Text, numbers and booleans are attributes in kebab case (`loop-focus`) and properties in camel case (`loopFocus`). Anything else, such as an array or a function, is a property.

**Value.** As on a native control, the attribute is the value it starts with and the property is the current one: `checked` in the HTML, `element.checked` in a script.

**Changes.** An event named after the value: `checkedchange`, `openchange`, `valuechange`.

**Forms.** Switch, Checkbox, Radio, Select and the others are form controls to the browser: their values submit, reset and validate with the `<form>` around them.
:::

## The same change, the same details

Every change callback gets a second value, the change's details, with the same fields in each framework: `reason` says what caused it (`'escape-key'`, `'outside-press'`), `event` is the browser's event, and `cancel()` stops it. [Composition](/handbook/composition) has an example.
