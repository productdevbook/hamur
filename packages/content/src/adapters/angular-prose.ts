import { Component, ElementRef, Renderer2, effect, inject, input } from "@angular/core"
import { injectApp, injectLink } from "@hamur/adapter-angular"
import { linkDefaultsOf } from "hamur/adapter"
import { isInternal } from "./internal.ts"

/** An internal `href` is written as `Link` writes it, its active and exact-active classes included; an external one as a plain `href`. */
@Component({ selector: "a", template: "<ng-content />" })
export class ProseA {
  readonly href = input<string>()

  constructor() {
    const element = inject<ElementRef<HTMLAnchorElement>>(ElementRef).nativeElement
    const renderer = inject(Renderer2)
    const defaults = linkDefaultsOf(injectApp())
    const link = injectLink(() => this.href() ?? "#")
    let written: string[] = []
    let marked: string[] = []
    effect(() => {
      const href = this.href()
      const slot = isInternal(href) ? link() : undefined
      const attributes = slot ? slot.attrs : href === undefined ? {} : { href }
      for (const name of written) if (!(name in attributes)) renderer.removeAttribute(element, name)
      for (const [name, value] of Object.entries(attributes)) renderer.setAttribute(element, name, value)
      written = Object.keys(attributes)
      const classes = [slot?.active && defaults.activeClass, slot?.exact && defaults.exactActiveClass].flatMap(
        (name) => (name ? name.split(/\s+/).filter(Boolean) : []),
      )
      for (const name of marked) if (!classes.includes(name)) renderer.removeClass(element, name)
      for (const name of classes) renderer.addClass(element, name)
      marked = classes
    })
  }
}

@Component({ selector: "h1", template: "<ng-content />" })
export class ProseH1 {}

@Component({ selector: "h2", template: "<ng-content />" })
export class ProseH2 {}

@Component({ selector: "h3", template: "<ng-content />" })
export class ProseH3 {}

@Component({ selector: "h4", template: "<ng-content />" })
export class ProseH4 {}

@Component({ selector: "h5", template: "<ng-content />" })
export class ProseH5 {}

@Component({ selector: "h6", template: "<ng-content />" })
export class ProseH6 {}

@Component({ selector: "p", template: "<ng-content />" })
export class ProseP {}

@Component({ selector: "ul", template: "<ng-content />" })
export class ProseUl {}

@Component({ selector: "ol", template: "<ng-content />" })
export class ProseOl {}

@Component({ selector: "li", template: "<ng-content />" })
export class ProseLi {}

@Component({ selector: "blockquote", template: "<ng-content />" })
export class ProseBlockquote {}

@Component({ selector: "code", template: "<ng-content />" })
export class ProseCode {}

@Component({ selector: "img", template: "" })
export class ProseImg {}

@Component({ selector: "table", template: "<ng-content />" })
export class ProseTable {}

@Component({ selector: "hr", template: "" })
export class ProseHr {}

@Component({ selector: "strong", template: "<ng-content />" })
export class ProseStrong {}

@Component({ selector: "em", template: "<ng-content />" })
export class ProseEm {}

/** The fence's `language`, `highlights` and `code` are inputs so that none is written as an attribute; `filename` is `data-filename`. */
@Component({ selector: "pre", template: "<ng-content />", host: { "[attr.data-filename]": "filename()" } })
export class ProsePre {
  readonly language = input<string>()
  readonly highlights = input<number[]>()
  readonly code = input<string>()
  readonly filename = input<string>()
}

/** The default prose component of each tag, which `ContentRenderer` merges under the app's files and its `components`. */
export const DEFAULTS = {
  a: ProseA,
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  h5: ProseH5,
  h6: ProseH6,
  p: ProseP,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  blockquote: ProseBlockquote,
  code: ProseCode,
  img: ProseImg,
  table: ProseTable,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
  pre: ProsePre,
}
