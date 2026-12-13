import { Component, effect, untracked, viewChild } from '@angular/core'
import { lightboxPrimitive } from '@hamur/ui-dom/lightbox'
import {
  LightboxAutoplayControl,
  LightboxBackdrop,
  LightboxCaption,
  LightboxClose,
  LightboxFullscreenButton,
  LightboxImage,
  LightboxNext,
  LightboxPopup,
  LightboxPortal,
  LightboxPrevious,
  LightboxRoot,
  LightboxSlide,
  LightboxThumbnail,
  LightboxThumbnails,
  LightboxTitle,
  LightboxTrigger,
  LightboxValue,
  LightboxViewport,
  LightboxZoomIn,
  LightboxZoomOut,
  LightboxHandle,
  createLightboxHandle,
} from '../../../../src/lightbox'
import { tokenOf } from '../../../../src/internals/primitive'
import { PortalBridgeBase, TestNodes, toNodes } from '../../adapter'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'

/** Bridge for `Lightbox.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-lightbox-portal',
  imports: [LightboxPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: LightboxPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurLightboxPortal
    #portal="hamurLightboxPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class LightboxPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<LightboxPortal>('portal')

  constructor() {
    super()
    this.portalElement = () => this.portal()?.portal.element
  }

  styleFn() {
    const style = this.props().style
    return typeof style === 'function' ? style : style ? () => style : undefined
  }

  attrs() {
    const { keepMounted, container, className, style, ...rest } = this.props()
    return rest
  }
}

type PartNode = ANode & { t: 'part' }
type ItemTemplate = (item: unknown, index: number) => unknown

/** `Lightbox.Viewport` with a function child: the child renders each index of the Viewport's `window()`. */
class LightboxViewportInst extends PartInst {
  private template: ItemTemplate | undefined
  private fromTemplate = false

  constructor(node: PartNode, env: Env) {
    super(node, env)
    this.template = templateOf(node)
  }

  protected override renderChildren(next: ANode[], injector = this.env.parentInjector) {
    if (this.template && !this.fromTemplate) {
      return
    }
    super.renderChildren(next, injector)
  }

  private renderWindow(indexes: readonly number[], items: readonly unknown[]) {
    this.fromTemplate = true
    try {
      super.renderChildren(
        toNodes([indexes.map((index) => this.template!(items[index], index))]),
        this.componentRef!.injector,
      )
    } finally {
      this.fromTemplate = false
    }
  }

  private read() {
    const injector = this.componentRef!.injector
    const root = injector.get(tokenOf(lightboxPrimitive))
    const items = (root.options?.().items as readonly unknown[] | undefined) ?? []
    return [injector.get(LightboxViewport).window(), items] as const
  }

  override init() {
    super.init()
    if (this.template) {
      effect(
        () => {
          const [indexes, items] = this.read()
          untracked(() => this.renderWindow(indexes, items))
        },
        { injector: this.componentRef!.injector },
      )
    }
  }

  override patch(next: ANode) {
    this.template = templateOf(next as PartNode)
    super.patch(next)
    if (this.template) {
      const [indexes, items] = untracked(() => this.read())
      this.renderWindow(indexes, items)
    }
  }
}

function templateOf(node: PartNode): ItemTemplate | undefined {
  const children = node.props.children
  return typeof children === 'function' ? children : undefined
}

const part = (directive: PartDef['directive'], tag: string): PartDef => ({
  kind: 'part',
  directive,
  tag,
  outputs: {},
})

export const Lightbox = {
  Root: {
    kind: 'part',
    directive: LightboxRoot,
    tag: 'div',
    outputs: {
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueChangeComplete: ['valueChangeComplete', (value) => [value]],
      onZoomChange: ['zoomChange', (event) => [event.zoom, event.details]],
      onPlayingChange: ['playingChange', (event) => [event.playing, event.details]],
    },
    noElement: true,
  } satisfies PartDef,
  Trigger: part(LightboxTrigger, 'button'),
  Portal: {
    kind: 'part',
    directive: LightboxPortal,
    tag: 'div',
    outputs: {},
    template: LightboxPortalBridge,
  } satisfies PartDef,
  Backdrop: part(LightboxBackdrop, 'div'),
  Popup: part(LightboxPopup, 'div'),
  Title: part(LightboxTitle, 'h2'),
  Close: part(LightboxClose, 'button'),
  Previous: part(LightboxPrevious, 'button'),
  Next: part(LightboxNext, 'button'),
  Value: part(LightboxValue, 'span'),
  ZoomIn: part(LightboxZoomIn, 'button'),
  ZoomOut: part(LightboxZoomOut, 'button'),
  AutoplayControl: part(LightboxAutoplayControl, 'button'),
  FullscreenButton: part(LightboxFullscreenButton, 'button'),
  Viewport: { ...part(LightboxViewport, 'div'), inst: LightboxViewportInst } satisfies PartDef,
  Slide: part(LightboxSlide, 'div'),
  Image: part(LightboxImage, 'img'),
  Caption: part(LightboxCaption, 'div'),
  Thumbnails: part(LightboxThumbnails, 'div'),
  Thumbnail: part(LightboxThumbnail, 'button'),
  Handle: LightboxHandle,
  createHandle: createLightboxHandle,
}
