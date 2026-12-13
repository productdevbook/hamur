import {
  Directive,
  ElementRef,
  Injector,
  Renderer2,
  DestroyRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  runInInjectionContext,
  signal,
  type OnInit,
} from "@angular/core"
import type { ImageMeta } from "hamur"
import { injectHead } from "@hamur/adapter-angular"
import type { SizesInput } from "../runtime/sizes.ts"
import type { ImageFit, ImageFormat, ImageModifiers, HamurImagePreset, HamurImageProvider } from "../types.ts"
import { imgAttributes } from "../runtime/index.ts"
import { createImgEvents, imagePreloadLink, placeholderStyle } from "../runtime/img.ts"

const optionalNumber = (value: unknown): number | undefined =>
  value === undefined ? undefined : numberAttribute(value)

/** An attribute binding takes a string, and `null` removes the attribute. */
export const strings = (attributes: Record<string, unknown>): Record<string, string | null> =>
  Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, value == null ? null : String(value)]))

/**
 * `<img hamurImg src="/hero.jpg" width="1200" alt="">`. The host bindings write what the other adapters' `Img`
 * writes on its `<img>`; every other attribute and listener stays the element's own. The props that are not attributes are
 * taken off the element. `src`, `srcset` and `sizes` are written only when they differ: the browser loads the image again on
 * every write, so a binding that rewrites the server's equal value during hydration fires `load` again.
 */
@Directive({
  selector: "img[hamurImg]",
  host: {
    "[attr.hamurImg]": "null",
    "[attr.densities]": "null",
    "[attr.format]": "null",
    "[attr.quality]": "null",
    "[attr.fit]": "null",
    "[attr.modifiers]": "null",
    "[attr.provider]": "null",
    "[attr.preset]": "null",
    "[attr.preload]": "null",
    "[attr.placeholder]": "null",
    "[attr.placeholderClass]": "null",
    "[attr.width]": "attrs()['width']",
    "[attr.height]": "attrs()['height']",
    "[attr.alt]": "attrs()['alt']",
    "[attr.loading]": "attrs()['loading']",
    "[attr.decoding]": "attrs()['decoding']",
    "[attr.fetchpriority]": "attrs()['fetchpriority']",
    "[style]": "painted()",
    "[class]": "paintedClass()",
  },
})
export class Img implements OnInit {
  readonly src = input.required<string | ImageMeta>()
  readonly alt = input<string>()
  readonly width = input<number | string>()
  readonly height = input<number | string>()
  readonly sizes = input<SizesInput>()
  readonly densities = input<number[]>()
  readonly format = input<ImageFormat>()
  readonly quality = input<number | undefined, unknown>(undefined, { transform: optionalNumber })
  readonly fit = input<ImageFit>()
  readonly modifiers = input<ImageModifiers>()
  readonly provider = input<HamurImageProvider>()
  readonly preset = input<HamurImagePreset>()
  readonly loading = input<"lazy" | "eager">()
  readonly decoding = input<string>()
  readonly fetchpriority = input<"high" | "low" | "auto">()
  readonly preload = input(false, { transform: booleanAttribute })
  readonly placeholder = input<string>()
  readonly placeholderClass = input<string>()

  private readonly injector = inject(Injector)
  private readonly loaded = signal(false)
  private readonly events = createImgEvents(
    () => ({}),
    (value) => this.loaded.set(value),
  )

  private readonly resolved = computed(() =>
    imgAttributes({
      src: this.src(),
      alt: this.alt(),
      width: this.width(),
      height: this.height(),
      sizes: this.sizes(),
      densities: this.densities(),
      format: this.format(),
      quality: this.quality(),
      fit: this.fit(),
      modifiers: this.modifiers(),
      provider: this.provider(),
      preset: this.preset(),
      loading: this.loading(),
      decoding: this.decoding(),
      fetchpriority: this.fetchpriority(),
      preload: this.preload(),
    }),
  )
  protected readonly attrs = computed(() => strings(this.resolved()))
  protected readonly painted = computed(() => {
    const url = this.placeholder()
    return this.loaded() || !url ? {} : placeholderStyle(url)
  })
  protected readonly paintedClass = computed(() => (this.loaded() ? "" : (this.placeholderClass() ?? "")))

  constructor() {
    const element = inject<ElementRef<HTMLImageElement>>(ElementRef).nativeElement
    const renderer = inject(Renderer2)
    effect(() => {
      const attrs = this.attrs()
      for (const name of ["src", "srcset", "sizes"]) {
        const value = attrs[name] ?? null
        if (element.getAttribute(name) === value) continue
        if (value === null) renderer.removeAttribute(element, name)
        else renderer.setAttribute(element, name, value)
      }
    })
    // Read at hydration: a server image the browser already finished fired its load before any listener existed.
    const finished = element.isConnected && element.complete && element.getAttribute("src") !== null
    const offLoad = renderer.listen(element, "load", (event: Event) => this.events.load(event))
    const offError = renderer.listen(element, "error", (event: Event) => this.events.error(event))
    inject(DestroyRef).onDestroy(() => {
      offLoad()
      offError()
    })
    // Angular's event replay captures a load that fired before hydration and replays it to `(load)` bindings itself;
    // only the directive's own state is caught up here, so no second load is dispatched.
    if (finished) afterNextRender(() => this.loaded.set(element.naturalWidth > 0))
  }

  ngOnInit(): void {
    if (this.preload())
      runInInjectionContext(this.injector, () => injectHead(() => ({ link: [imagePreloadLink(this.resolved())] })))
  }
}
