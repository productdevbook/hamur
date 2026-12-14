import {
  Component,
  ElementRef,
  Injector,
  Renderer2,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  numberAttribute,
  runInInjectionContext,
  signal,
  viewChild,
  type OnInit,
} from "@angular/core"
import type { ImageMeta } from "hamur"
import { injectHead } from "@hamur/adapter-angular"
import type { SizesInput } from "../runtime/sizes.ts"
import type { ImageFit, ImageFormat, ImageModifiers, HamurImagePreset, HamurImageProvider } from "../types.ts"
import { pictureAttributes } from "../runtime/index.ts"
import { applyPlaceholder, createImgEvents } from "../runtime/img.ts"
import { picturePreloadLink } from "../runtime/picture.ts"
import { strings } from "./angular-img.ts"

const optionalNumber = (value: unknown): number | undefined =>
  value === undefined ? undefined : numberAttribute(value)

/**
 * `<hamur-picture src="/hero.jpg" format="webp" width="1200" alt="" />`, one `<source>` per format and the
 * `<img>` in the source's own format, or the `<img>` alone when the provider makes no other format.
 */
@Component({
  selector: "hamur-picture",
  template: `@if (parts().sources.length > 0) {
    <picture>
      @for (source of parts().sources; track source.type) {
        <source [attr.type]="source.type" [attr.srcset]="source.srcset" [attr.sizes]="source.sizes" />
      }
      <img
        #img
        [attr.src]="shown()['src']"
        [attr.srcset]="shown()['srcset']"
        [attr.sizes]="shown()['sizes']"
        [attr.width]="shown()['width']"
        [attr.height]="shown()['height']"
        [attr.alt]="shown()['alt']"
        [attr.loading]="shown()['loading']"
        [attr.decoding]="shown()['decoding']"
        [attr.fetchpriority]="shown()['fetchpriority']"
        [attr.style]="shown()['style']"
        [attr.class]="shown()['class']"
      />
    </picture>
  } @else {
    <img
      #img
      [attr.src]="shown()['src']"
      [attr.srcset]="shown()['srcset']"
      [attr.sizes]="shown()['sizes']"
      [attr.width]="shown()['width']"
      [attr.height]="shown()['height']"
      [attr.alt]="shown()['alt']"
      [attr.loading]="shown()['loading']"
      [attr.decoding]="shown()['decoding']"
      [attr.fetchpriority]="shown()['fetchpriority']"
      [attr.style]="shown()['style']"
      [attr.class]="shown()['class']"
    />
  }`,
})
export class Picture implements OnInit {
  readonly src = input.required<string | ImageMeta>()
  readonly alt = input<string>()
  readonly width = input<number | string>()
  readonly height = input<number | string>()
  readonly sizes = input<SizesInput>()
  readonly densities = input<number[]>()
  readonly format = input<ImageFormat | ImageFormat[]>()
  readonly legacyFormat = input<ImageFormat>()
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
  private readonly element = viewChild<ElementRef<HTMLImageElement>>("img")
  private readonly events = createImgEvents(
    () => ({}),
    (value) => this.loaded.set(value),
  )

  protected readonly parts = computed(() =>
    pictureAttributes({
      src: this.src(),
      alt: this.alt(),
      width: this.width(),
      height: this.height(),
      sizes: this.sizes(),
      densities: this.densities(),
      format: this.format(),
      legacyFormat: this.legacyFormat(),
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
  protected readonly shown = computed(() =>
    strings(
      applyPlaceholder(
        this.parts().img,
        { placeholder: this.placeholder(), placeholderClass: this.placeholderClass() },
        this.loaded(),
      ),
    ),
  )

  constructor() {
    const renderer = inject(Renderer2)
    afterRenderEffect((onCleanup) => {
      const image = this.element()?.nativeElement
      if (!image) return
      onCleanup(renderer.listen(image, "load", (event: Event) => this.events.load(event)))
      onCleanup(renderer.listen(image, "error", (event: Event) => this.events.error(event)))
      this.events.replay(image)
    })
  }

  ngOnInit(): void {
    if (this.preload())
      runInInjectionContext(this.injector, () => injectHead(() => ({ link: [picturePreloadLink(this.parts())] })))
  }
}
