import { Directive, computed, input } from '@angular/core'
import {
  AnnouncementBannerRoot as AnnouncementBannerRootPrimitive,
  AnnouncementBannerRegion as AnnouncementBannerRegionPrimitive,
  AnnouncementBannerItem as AnnouncementBannerItemPrimitive,
  AnnouncementBannerClose as AnnouncementBannerClosePrimitive,
  AnnouncementBannerStatus as AnnouncementBannerStatusPrimitive,
} from '@hamur/ui-angular/announcement-banner'
import {
  announcementBannerClassName,
  announcementBannerRegionClassName,
  announcementBannerItemClassName,
  announcementBannerCloseClassName,
  announcementBannerStatusClassName,
} from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAnnouncementBanner]',
  hostDirectives: [
    {
      directive: AnnouncementBannerRootPrimitive,
      inputs: [
        'items',
        'dismissed',
        'defaultDismissed',
        'storageKey',
        'storage',
        'finalFocus',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['dismissedChange'],
    },
  ],
  host: { 'data-slot': 'announcement-banner', '[class]': 'computedClass()' },
})
class AnnouncementBanner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(announcementBannerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAnnouncementBannerRegion]',
  hostDirectives: [
    { directive: AnnouncementBannerRegionPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'announcement-banner-region', '[class]': 'computedClass()' },
})
class AnnouncementBannerRegion {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(announcementBannerRegionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAnnouncementBannerItem]',
  hostDirectives: [
    { directive: AnnouncementBannerItemPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'announcement-banner-item', '[class]': 'computedClass()' },
})
class AnnouncementBannerItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(announcementBannerItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAnnouncementBannerClose]',
  hostDirectives: [
    {
      directive: AnnouncementBannerClosePrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'announcement-banner-item-close', '[class]': 'computedClass()' },
})
class AnnouncementBannerClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(announcementBannerCloseClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAnnouncementBannerStatus]',
  hostDirectives: [
    { directive: AnnouncementBannerStatusPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'announcement-banner-status', '[class]': 'computedClass()' },
})
class AnnouncementBannerStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(announcementBannerStatusClassName, this.userClass()),
  )
}

export {
  AnnouncementBanner,
  AnnouncementBannerRegion,
  AnnouncementBannerItem,
  AnnouncementBannerClose,
  AnnouncementBannerStatus,
}
