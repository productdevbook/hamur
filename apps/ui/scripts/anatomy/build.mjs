// Writes the component covers and technical sheets of /components (app/lib/anatomy.generated.ts)
// and their styles (app/lib/anatomy.css). Run after editing drawing.mjs or sheets.mjs:
//   node scripts/anatomy/build.mjs
// Each drawing is a static SVG string coloured only by the site's tokens and `--accent`, the
// framework's colour, so one string serves every framework and both themes.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sliderCover, sliderDrawing, DRAWING_CSS } from './drawing.mjs'
import * as K from './sheets.mjs'

const LIB = join(dirname(fileURLToPath(import.meta.url)), '../../app/lib')

const anatomy = {
  accordion: [K.accordionCover, K.accordionDrawing],
  'alert-dialog': [K.alertDialogCover, K.alertDialogDrawing],
  'announcement-banner': [K.announcementBannerCover, K.announcementBannerDrawing],
  'animated-image': [K.animatedImageCover, K.animatedImageDrawing],
  'angle-slider': [K.angleSliderCover, K.angleSliderDrawing],
  'alphabet-index': [K.alphabetIndexCover, K.alphabetIndexDrawing],
  autocomplete: [K.autocompleteCover, K.autocompleteDrawing],
  'availability-grid': [K.availabilityGridCover, K.availabilityGridDrawing],
  avatar: [K.avatarCover, K.avatarDrawing],
  'bottom-navigation': [K.bottomNavigationCover, K.bottomNavigationDrawing],
  breadcrumb: [K.breadcrumbCover, K.breadcrumbDrawing],
  button: [K.buttonCover, K.buttonDrawing],
  calendar: [K.calendarCover, K.calendarDrawing],
  'calendar-heatmap': [K.calendarHeatmapCover, K.calendarHeatmapDrawing],
  'camera-capture': [K.cameraCaptureCover, K.cameraCaptureDrawing],
  carousel: [K.carouselCover, K.carouselDrawing],
  cascader: [K.cascaderCover, K.cascaderDrawing],
  checkbox: [K.checkboxCover, K.checkboxDrawing],
  'checkbox-group': [K.checkboxGroupCover, K.checkboxGroupDrawing],
  citation: [K.citationCover, K.citationDrawing],
  clipboard: [K.clipboardCover, K.clipboardDrawing],
  collapsible: [K.collapsibleCover, K.collapsibleDrawing],
  'color-mode': [K.colorModeCover, K.colorModeDrawing],
  'color-picker': [K.colorPickerCover, K.colorPickerDrawing],
  'color-swatch': [K.colorSwatchCover, K.colorSwatchDrawing],
  'color-swatch-picker': [K.colorSwatchPickerCover, K.colorSwatchPickerDrawing],
  combobox: [K.comboboxCover, K.comboboxDrawing],
  composite: [K.compositeCover, K.compositeDrawing],
  'context-menu': [K.contextMenuCover, K.contextMenuDrawing],
  'csp-provider': [K.cspProviderCover, K.cspProviderDrawing],
  'currency-input': [K.currencyInputCover, K.currencyInputDrawing],
  'data-table': [K.dataTableCover, K.dataTableDrawing],
  'date-field': [K.dateFieldCover, K.dateFieldDrawing],
  'date-picker': [K.datePickerCover, K.datePickerDrawing],
  'date-range-picker': [K.dateRangePickerCover, K.dateRangePickerDrawing],
  'date-time-field': [K.dateTimeFieldCover, K.dateTimeFieldDrawing],
  'duration-field': [K.durationFieldCover, K.durationFieldDrawing],
  dialog: [K.dialogCover, K.dialogDrawing],
  'direction-provider': [K.directionProviderCover, K.directionProviderDrawing],
  drawer: [K.drawerCover, K.drawerDrawing],
  'drill-down-menu': [K.drillDownMenuCover, K.drillDownMenuDrawing],
  editable: [K.editableCover, K.editableDrawing],
  'emoji-picker': [K.emojiPickerCover, K.emojiPickerDrawing],
  field: [K.fieldCover, K.fieldDrawing],
  'file-upload': [K.fileUploadCover, K.fileUploadDrawing],
  'floating-panel': [K.floatingPanelCover, K.floatingPanelDrawing],
  'focus-trap': [K.focusTrapCover, K.focusTrapDrawing],
  form: [K.formCover, K.formDrawing],
  'grid-list': [K.gridListCover, K.gridListDrawing],
  header: [K.headerCover, K.headerDrawing],
  hotkeys: [K.hotkeysCover, K.hotkeysDrawing],
  'image-compare': [K.imageCompareCover, K.imageCompareDrawing],
  'image-cropper': [K.imageCropperCover, K.imageCropperDrawing],
  'infinite-scroll': [K.infiniteScrollCover, K.infiniteScrollDrawing],
  'inline-completion': [K.inlineCompletionCover, K.inlineCompletionDrawing],
  input: [K.inputCover, K.inputDrawing],
  'json-tree-view': [K.jsonTreeViewCover, K.jsonTreeViewDrawing],
  'link-card': [K.linkCardCover, K.linkCardDrawing],
  listbox: [K.listboxCover, K.listboxDrawing],
  log: [K.logCover, K.logDrawing],
  'reasoning-disclosure': [K.reasoningDisclosureCover, K.reasoningDisclosureDrawing],
  marquee: [K.marqueeCover, K.marqueeDrawing],
  'list-detail': [K.listDetailCover, K.listDetailDrawing],
  'loading-overlay': [K.loadingOverlayCover, K.loadingOverlayDrawing],
  'agent-avatar': [K.agentAvatarCover, K.agentAvatarDrawing],
  lightbox: [K.lightboxCover, K.lightboxDrawing],
  'live-announcer': [K.liveAnnouncerCover, K.liveAnnouncerDrawing],
  'masked-input': [K.maskedInputCover, K.maskedInputDrawing],
  'media-player': [K.mediaPlayerCover, K.mediaPlayerDrawing],
  'mention-input': [K.mentionInputCover, K.mentionInputDrawing],
  menu: [K.menuCover, K.menuDrawing],
  menubar: [K.menubarCover, K.menubarDrawing],
  'message-thread': [K.messageThreadCover, K.messageThreadDrawing],
  meter: [K.meterCover, K.meterDrawing],
  'meter-group': [K.meterGroupCover, K.meterGroupDrawing],
  'month-calendar': [K.monthCalendarCover, K.monthCalendarDrawing],
  'month-field': [K.monthFieldCover, K.monthFieldDrawing],
  'month-picker': [K.monthPickerCover, K.monthPickerDrawing],
  'month-range-calendar': [K.monthRangeCalendarCover, K.monthRangeCalendarDrawing],
  'month-range-picker': [K.monthRangePickerCover, K.monthRangePickerDrawing],
  'overflow-list': [K.overflowListCover, K.overflowListDrawing],
  'navigation-menu': [K.navigationMenuCover, K.navigationMenuDrawing],
  'number-field': [K.numberFieldCover, K.numberFieldDrawing],
  'otp-field': [K.otpCover, K.otpDrawing],
  pagination: [K.paginationCover, K.paginationDrawing],
  'password-input': [K.passwordInputCover, K.passwordInputDrawing],
  'payment-card': [K.paymentCardCover, K.paymentCardDrawing],
  'phone-input': [K.phoneInputCover, K.phoneInputDrawing],
  popconfirm: [K.popconfirmCover, K.popconfirmDrawing],
  popover: [K.popoverCover, K.popoverDrawing],
  presence: [K.presenceCover, K.presenceDrawing],
  'preview-card': [K.previewCardCover, K.previewCardDrawing],
  progress: [K.progressCover, K.progressDrawing],
  'progress-group': [K.progressGroupCover, K.progressGroupDrawing],
  'prompt-input': [K.promptInputCover, K.promptInputDrawing],
  'qr-code': [K.qrCodeCover, K.qrCodeDrawing],
  radio: [K.radioCover, K.radioDrawing],
  'radio-group': [K.radioGroupCover, K.radioGroupDrawing],
  'range-calendar': [K.rangeCalendarCover, K.rangeCalendarDrawing],
  rating: [K.ratingCover, K.ratingDrawing],
  'rating-display': [K.ratingDisplayCover, K.ratingDisplayDrawing],
  'save-bar': [K.saveBarCover, K.saveBarDrawing],
  repeater: [K.repeaterCover, K.repeaterDrawing],
  'rolling-number': [K.rollingNumberCover, K.rollingNumberDrawing],
  scheduler: [K.schedulerCover, K.schedulerDrawing],
  'scroll-area': [K.scrollAreaCover, K.scrollAreaDrawing],
  'search-field': [K.searchFieldCover, K.searchFieldDrawing],
  'search-highlight': [K.searchHighlightCover, K.searchHighlightDrawing],
  'section-nav': [K.sectionNavCover, K.sectionNavDrawing],
  'segment-group': [K.segmentGroupCover, K.segmentGroupDrawing],
  select: [K.selectCover, K.selectDrawing],
  separator: [K.separatorCover, K.separatorDrawing],
  sidebar: [K.sidebarCover, K.sidebarDrawing],
  'signature-pad': [K.signaturePadCover, K.signaturePadDrawing],
  'skip-nav-link': [K.skipNavLinkCover, K.skipNavLinkDrawing],
  slider: [sliderCover, sliderDrawing],
  'sortable-list': [K.sortableListCover, K.sortableListDrawing],
  splitter: [K.splitterCover, K.splitterDrawing],
  spotlight: [K.spotlightCover, K.spotlightDrawing],
  stepper: [K.stepperCover, K.stepperDrawing],
  stories: [K.storiesCover, K.storiesDrawing],
  sticky: [K.stickyCover, K.stickyDrawing],
  'swipe-actions': [K.swipeActionsCover, K.swipeActionsDrawing],
  switch: [K.switchCover, K.switchDrawing],
  'table-of-contents': [K.tableOfContentsCover, K.tableOfContentsDrawing],
  tabs: [K.tabsCover, K.tabsDrawing],
  'tag-group': [K.tagGroupCover, K.tagGroupDrawing],
  'tags-input': [K.tagsInputCover, K.tagsInputDrawing],
  'textarea-autosize': [K.textareaAutosizeCover, K.textareaAutosizeDrawing],
  'time-field': [K.timeFieldCover, K.timeFieldDrawing],
  'time-picker': [K.timePickerCover, K.timePickerDrawing],
  'time-range-picker': [K.timeRangePickerCover, K.timeRangePickerDrawing],
  timer: [K.timerCover, K.timerDrawing],
  toast: [K.toastCover, K.toastDrawing],
  toggle: [K.toggleCover, K.toggleDrawing],
  'toggle-group': [K.toggleGroupCover, K.toggleGroupDrawing],
  toolbar: [K.toolbarCover, K.toolbarDrawing],
  tooltip: [K.tooltipCover, K.tooltipDrawing],
  tour: [K.tourCover, K.tourDrawing],
  'transfer-list': [K.transferListCover, K.transferListDrawing],
  tree: [K.treeCover, K.treeDrawing],
  'token-field': [K.tokenFieldCover, K.tokenFieldDrawing],
  'tree-select': [K.treeSelectCover, K.treeSelectDrawing],
  treegrid: [K.treegridCover, K.treegridDrawing],
  'truncated-text': [K.truncatedTextCover, K.truncatedTextDrawing],
  virtualizer: [K.virtualizerCover, K.virtualizerDrawing],
  'voice-recorder': [K.voiceRecorderCover, K.voiceRecorderDrawing],
  'visually-hidden': [K.visuallyHiddenCover, K.visuallyHiddenDrawing],
  'wheel-picker': [K.wheelPickerCover, K.wheelPickerDrawing],
  'year-calendar': [K.yearCalendarCover, K.yearCalendarDrawing],
  'year-field': [K.yearFieldCover, K.yearFieldDrawing],
  'year-picker': [K.yearPickerCover, K.yearPickerDrawing],
  'year-range-calendar': [K.yearRangeCalendarCover, K.yearRangeCalendarDrawing],
  'year-range-picker': [K.yearRangePickerCover, K.yearRangePickerDrawing],
  'week-calendar': [K.weekCalendarCover, K.weekCalendarDrawing],
  'week-picker': [K.weekPickerCover, K.weekPickerDrawing],
  'zoomable-view': [K.zoomableViewCover, K.zoomableViewDrawing],
}

const entries = Object.entries(anatomy).map(
  ([id, [cover, sheet]]) =>
    `  ${JSON.stringify(id)}: {\n    cover: ${JSON.stringify(cover())},\n    sheet: ${JSON.stringify(sheet())},\n  },`,
)
writeFileSync(
  join(LIB, 'anatomy.generated.ts'),
  `// Generated by scripts/anatomy/build.mjs; do not edit. One cover (the card's thumbnail) and one
// technical sheet (the card's hover preview) per component page, as SVG markup.
export const anatomy: Record<string, { cover: string; sheet: string }> = {\n${entries.join('\n')}\n}\n`,
)

const drawingCss = [DRAWING_CSS, K.SHEETS_CSS, K.SHEETS2_CSS, K.SHEETS3_CSS, K.SHEETS4_CSS]
  .join('')
  .replaceAll('--fw', '--accent')
writeFileSync(
  join(LIB, 'anatomy.css'),
  `/* Generated by scripts/anatomy/build.mjs; do not edit. The drawings of /components (.dw), in the
   site's tokens; \`--accent\` is the framework's colour. */
${drawingCss.trim()}

/* The card's cover and the hover sheet. */
.ip-thumb[data-cover] {
  padding: 2px 6px;
  box-sizing: border-box;
}
.ip-thumb .dw {
  width: 100%;
  height: 100%;
}
.ip-anatomy {
  box-sizing: border-box;
  width: min(640px, calc(100vw - 24px));
  padding: 10px;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  background: var(--bg);
  color: var(--fg);
  box-shadow: 0 18px 50px -12px rgb(0 0 0 / 0.28), 0 2px 8px rgb(0 0 0 / 0.08);
  transform-origin: var(--transform-origin);
  transition: opacity 160ms ease, transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
}
.ip-anatomy[data-starting-style],
.ip-anatomy[data-ending-style] {
  opacity: 0;
  transform: translateY(4px) scale(0.985);
}
.ip-sheet {
  overflow-x: auto;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background-color: var(--bg);
  background-image:
    linear-gradient(var(--line) 1px, transparent 1px),
    linear-gradient(90deg, var(--line) 1px, transparent 1px);
  background-size: 16px 16px;
}
.ip-sheet .dw {
  min-width: 560px;
}
@media (prefers-reduced-motion: reduce) {
  .ip-anatomy {
    transition: none;
  }
}
`,
)
console.log(`wrote ${Object.keys(anatomy).length} drawings`)
