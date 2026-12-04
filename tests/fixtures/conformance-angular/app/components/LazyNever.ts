import { Component } from "@angular/core"

Object.assign(globalThis, { __lazyNeverLoaded: true })

@Component({ selector: "lazy-never", template: `<p>never-hydrated</p>` })
export class LazyNever {}
