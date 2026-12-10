# Angular

## Intro

`@hamur/ui-angular` is the Angular package: standalone directives with signals, zoneless, with no `NgModule`. A part is an attribute directive on an element you write, so it adds no tag of its own.

## Parts

Each component exports its directives and an `imports` array named after it.

```ts
import { Component } from '@angular/core'
import { Switch } from '@hamur/ui-angular/switch'

@Component({
  selector: 'app-example',
  imports: [Switch],
  template: `
    <span hamurSwitchRoot class="switch" (checkedChange)="onChange($event.checked, $event.details)">
      <span hamurSwitchThumb class="thumb"></span>
    </span>
  `,
})
export class Example {}
```

The selector is the part's name: `[hamurSwitchRoot]`, `[hamurFieldLabel]`, `form[hamurForm]`. You choose the element. A root with no element sits on `ng-container`, and a portal on `ng-template`. Content is the element's own content.

## Props and events

- Inputs are signal inputs with upstream's names (`checked`, `disabled`, `nativeButton`); boolean inputs also work as bare attributes.
- Each callback with `details` is an output named without `on`: `checkedChange`, `openChange`, `valueChange`. It emits one object, `{ checked, details }`, `{ open, details }` or `{ value, details }`.
- `details.cancel()` in the listener works, since outputs emit synchronously.
- Native events are your own `(click)` and `(keydown)`; your listener runs first, so `event.preventBaseUIHandler()` works.

## Styling

`class`, `[class.x]`, `[style.x]` and `[ngClass]` keep working; the directive only adds and removes what it owns. For the function-of-state form there are two inputs: `className`, a string or `(state) => string`, and `styleFn`, `(state) => object`.

## render

There is no `render` input. The element you put the directive on replaces the element form: write `<button hamurSwitchRoot nativeButton>`. The function form cannot be reached, since a directive cannot replace its host; read state through `exportAs`, the `data-*` attributes or `className`.

## Refs

A template reference variable gives the element (`#el`); `#root="hamurSwitchRoot"` gives the directive. The directive carries the handles upstream has as refs: `inputElement()`, `validate()` on `Field.Root`, `validate(name?)` on `Form`. `inputRef` and `actionsRef` are also inputs that take a `{ current }` object.

## Binding

A part is controlled when its value input is defined on the first read. There is no `[(checked)]`, `[(open)]` or `[(value)]`: the two-way form has no `details` and cannot be canceled. Bind the value and listen to its output.

## Coming from @base-ui/react

- Import the `imports` array from `@hamur/ui-angular/<component>` and add it to your component.
- `<Switch.Root>` becomes `<span hamurSwitchRoot>` on the element you choose.
- `onCheckedChange={(checked, details) => …}` becomes `(checkedChange)="fn($event.checked, $event.details)"`.
- `render={<button />}` becomes the element you write; there is no function `render`.
- `style={(state) => …}` becomes `[styleFn]`.
- `ref` becomes a template reference variable; state is on `exportAs`.
