# @hamur/adapter-angular

The Angular 22 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. Pages, layouts and the error page are standalone `@Component` classes in `.ts` files, compiled ahead of time with Angular's own compiler; Angular's partial-compiled packages are linked in the same build. It gives you `injectData`, `injectHead`, `injectState` and the other inject functions, which return signals, and directives such as `a[hamurLink]`. Server rendering sends the string as one chunk. Routing, data, head, state and the server come from `hamur`, not from `@angular/router`.

One app uses one library. Set `framework: "angular"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-angular @angular/core @angular/common @angular/compiler @angular/platform-browser @angular/platform-server @angular/compiler-cli rxjs
bun add -d typescript@~6.0.3
```

The Angular compiler runs on TypeScript 6.0; TypeScript 7 does not ship the JavaScript API it needs.

Or start from a template: `bunx hamur init my-app --framework angular`.

## Example

`app/pages/post.ts`:

```ts
import { Component } from "@angular/core"
import { getPost } from "#server"
import { injectData, injectHead, injectState, read } from "@hamur/adapter-angular"

export const reads = { post: read(getPost) }

@Component({
  template: `<button type="button" (click)="likes.set(likes() + 1)">{{ data().post.title }}: {{ likes() }}</button>`,
})
export default class Post {
  readonly data = injectData(reads)
  readonly likes = injectState("likes", 0)

  constructor() {
    injectHead(() => ({ title: this.data().post.title }))
  }
}
```

An inject function must run in an injection context: a constructor, a field initializer or a factory.

## Docs

[Documentation](https://docs.productdevbook.com/) and the [Angular section of the adapters page](https://docs.productdevbook.com/adapters#angular). MIT license.
