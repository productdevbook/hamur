import type { PartTree } from '../../../../packages/ui-core/src/primitive/tree'
import { buttonTree } from '../../../../packages/ui-core/src/button'
import { checkboxGroupTree } from '../../../../packages/ui-core/src/checkbox-group'
import { cspProviderTree } from '../../../../packages/ui-core/src/csp'
import { fieldsetTree } from '../../../../packages/ui-core/src/fieldset'
import { formTree } from '../../../../packages/ui-core/src/form'
import { inputTree } from '../../../../packages/ui-core/src/input'
import { meterTree } from '../../../../packages/ui-core/src/meter'
import { progressTree } from '../../../../packages/ui-core/src/progress'
import { separatorTree } from '../../../../packages/ui-core/src/separator'
import { switchTree } from '../../../../packages/ui-core/src/switch'
import { toggleTree } from '../../../../packages/ui-core/src/toggle'
import { visuallyHiddenTree } from '../../../../packages/ui-core/src/visually-hidden'
import { accordionTree } from '../../../../packages/ui-dom/src/accordion'
import { angleSliderTree } from '../../../../packages/ui-dom/src/angle-slider'
import { autocompleteTree } from '../../../../packages/ui-dom/src/autocomplete'
import { avatarTree } from '../../../../packages/ui-dom/src/avatar'
import { breadcrumbTree } from '../../../../packages/ui-dom/src/breadcrumb'
import { carouselTree } from '../../../../packages/ui-dom/src/carousel'
import { checkboxTree } from '../../../../packages/ui-dom/src/checkbox'
import { clipboardTree } from '../../../../packages/ui-dom/src/clipboard'
import { collapsibleTree } from '../../../../packages/ui-dom/src/collapsible'
import { colorPickerTree } from '../../../../packages/ui-dom/src/color-picker'
import { colorSwatchTree } from '../../../../packages/ui-dom/src/color-swatch'
import { colorSwatchPickerTree } from '../../../../packages/ui-dom/src/color-swatch-picker'
import { comboboxTree } from '../../../../packages/ui-dom/src/combobox-primitive'
import { compositeTree } from '../../../../packages/ui-dom/src/composite'
import { currencyInputTree } from '../../../../packages/ui-dom/src/currency-input'
import { dataTableTree } from '../../../../packages/ui-dom/src/data-table-primitive'
import { treegridTree } from '../../../../packages/ui-dom/src/treegrid-primitive'
import { alertDialogTree, dialogTree } from '../../../../packages/ui-dom/src/dialog'
import { drawerTree } from '../../../../packages/ui-dom/src/drawer'
import { editableTree } from '../../../../packages/ui-dom/src/editable'
import { fieldTree } from '../../../../packages/ui-dom/src/field'
import { fileUploadTree } from '../../../../packages/ui-dom/src/file-upload'
import { floatingPanelTree } from '../../../../packages/ui-dom/src/floating-panel'
import { focusTrapTree } from '../../../../packages/ui-dom/src/focus-trap'
import { emojiPickerTree } from '../../../../packages/ui-dom/src/emoji-picker'
import { gridListTree } from '../../../../packages/ui-dom/src/grid-list'
import { imageCropperTree } from '../../../../packages/ui-dom/src/image-cropper'
import { infiniteScrollTree } from '../../../../packages/ui-dom/src/infinite-scroll'
import { jsonTreeViewTree } from '../../../../packages/ui-dom/src/json-tree-view'
import { listboxTree } from '../../../../packages/ui-dom/src/listbox'
import { liveAnnouncerTree } from '../../../../packages/ui-dom/src/live-announcer'
import { marqueeTree } from '../../../../packages/ui-dom/src/marquee'
import { maskedInputTree } from '../../../../packages/ui-dom/src/masked-input'
import { paymentCardTree } from '../../../../packages/ui-dom/src/payment-card'
import { mediaPlayerTree } from '../../../../packages/ui-dom/src/media-player-primitive'
import { mentionInputTree } from '../../../../packages/ui-dom/src/mention-input'
import { tokenFieldTree } from '../../../../packages/ui-dom/src/token-field'
import { contextMenuTree, menuTree } from '../../../../packages/ui-dom/src/menu'
import { menubarTree } from '../../../../packages/ui-dom/src/menubar'
import { meterGroupTree } from '../../../../packages/ui-dom/src/meter-group'
import { navigationMenuTree } from '../../../../packages/ui-dom/src/navigation-menu'
import { numberFieldTree } from '../../../../packages/ui-dom/src/number-field'
import { otpFieldTree } from '../../../../packages/ui-dom/src/otp-field'
import { overflowListTree } from '../../../../packages/ui-dom/src/overflow-list'
import { paginationTree } from '../../../../packages/ui-dom/src/pagination'
import { passwordInputTree } from '../../../../packages/ui-dom/src/password-input'
import { popconfirmTree } from '../../../../packages/ui-dom/src/popconfirm'
import { popoverTree } from '../../../../packages/ui-dom/src/popover'
import { presenceTree } from '../../../../packages/ui-dom/src/presence'
import { previewCardTree } from '../../../../packages/ui-dom/src/preview-card'
import { progressGroupTree } from '../../../../packages/ui-dom/src/progress-group'
import { qrCodeTree } from '../../../../packages/ui-dom/src/qr-code'
import { agentAvatarTree } from '../../../../packages/ui-dom/src/agent-avatar'
import { radioTree } from '../../../../packages/ui-dom/src/radio'
import { radioGroupTree } from '../../../../packages/ui-dom/src/radio-group'
import { ratingTree } from '../../../../packages/ui-dom/src/rating'
import { ratingDisplayTree } from '../../../../packages/ui-dom/src/rating-display'
import { scrollAreaTree } from '../../../../packages/ui-dom/src/scroll-area'
import { searchFieldTree } from '../../../../packages/ui-dom/src/search-field'
import { searchHighlightTree } from '../../../../packages/ui-dom/src/search-highlight'
import { segmentGroupTree } from '../../../../packages/ui-dom/src/segment-group'
import { selectTree } from '../../../../packages/ui-dom/src/select'
import { signaturePadTree } from '../../../../packages/ui-dom/src/signature-pad'
import { skipNavLinkTree } from '../../../../packages/ui-dom/src/skip-nav-link'
import { sliderTree } from '../../../../packages/ui-dom/src/slider'
import { sortableListTree } from '../../../../packages/ui-dom/src/sortable-list'
import { repeaterTree } from '../../../../packages/ui-dom/src/repeater'
import { splitterTree } from '../../../../packages/ui-dom/src/splitter'
import { spotlightTree } from '../../../../packages/ui-dom/src/spotlight'
import { stepperTree } from '../../../../packages/ui-dom/src/stepper'
import { tabsTree } from '../../../../packages/ui-dom/src/tabs'
import { tagGroupTree } from '../../../../packages/ui-dom/src/tag-group'
import { tagsInputTree } from '../../../../packages/ui-dom/src/tags-input'
import { textareaAutosizeTree } from '../../../../packages/ui-dom/src/textarea-autosize'
import { timerTree } from '../../../../packages/ui-dom/src/timer'
import { toastTree } from '../../../../packages/ui-dom/src/toast'
import { toggleGroupTree } from '../../../../packages/ui-dom/src/toggle-group'
import { toolbarTree } from '../../../../packages/ui-dom/src/toolbar'
import { tooltipTree } from '../../../../packages/ui-dom/src/tooltip'
import { tourTree } from '../../../../packages/ui-dom/src/tour-primitive'
import { transferListTree } from '../../../../packages/ui-dom/src/transfer-list-primitive'
import { treeTree } from '../../../../packages/ui-dom/src/tree'
import { treeSelectTree } from '../../../../packages/ui-dom/src/tree-select'
import { dateFieldTree } from '../../../../packages/ui-dom/src/date-field'
import { timeFieldTree } from '../../../../packages/ui-dom/src/time-field'
import { durationFieldTree } from '../../../../packages/ui-dom/src/duration-field'
import { dateTimeFieldTree } from '../../../../packages/ui-dom/src/date-time-field'
import { monthFieldTree } from '../../../../packages/ui-dom/src/month-field'
import { yearFieldTree } from '../../../../packages/ui-dom/src/year-field'
import { calendarTree } from '../../../../packages/ui-dom/src/calendar-primitive'
import { rangeCalendarTree } from '../../../../packages/ui-dom/src/range-calendar'
import { monthCalendarTree } from '../../../../packages/ui-dom/src/month-calendar'
import { monthRangeCalendarTree } from '../../../../packages/ui-dom/src/month-range-calendar'
import { yearCalendarTree } from '../../../../packages/ui-dom/src/year-calendar'
import { yearRangeCalendarTree } from '../../../../packages/ui-dom/src/year-range-calendar'
import { datePickerTree } from '../../../../packages/ui-dom/src/date-picker'
import { dateRangePickerTree } from '../../../../packages/ui-dom/src/date-range-picker'
import { monthPickerTree } from '../../../../packages/ui-dom/src/month-picker'
import { monthRangePickerTree } from '../../../../packages/ui-dom/src/month-range-picker'
import { sidebarTree } from '../../../../packages/ui-dom/src/sidebar'
import { lightboxTree } from '../../../../packages/ui-dom/src/lightbox'
import { calendarHeatmapTree } from '../../../../packages/ui-dom/src/calendar-heatmap'
import { promptInputTree } from '../../../../packages/ui-dom/src/prompt-input'
import { imageCompareTree } from '../../../../packages/ui-dom/src/image-compare'
import { availabilityGridTree } from '../../../../packages/ui-dom/src/availability-grid'
import { swipeActionsTree } from '../../../../packages/ui-dom/src/swipe-actions'
import { bottomNavigationTree } from '../../../../packages/ui-dom/src/bottom-navigation'
import { voiceRecorderTree } from '../../../../packages/ui-dom/src/voice-recorder'
import { inlineCompletionTree } from '../../../../packages/ui-dom/src/inline-completion'
import { sectionNavTree } from '../../../../packages/ui-dom/src/section-nav'
import { loadingOverlayTree } from '../../../../packages/ui-dom/src/loading-overlay'
import { rollingNumberTree } from '../../../../packages/ui-dom/src/rolling-number'
import { zoomableViewTree } from '../../../../packages/ui-dom/src/zoomable-view'
import { stickyTree } from '../../../../packages/ui-dom/src/sticky'
import { saveBarTree } from '../../../../packages/ui-dom/src/save-bar'
import { tableOfContentsTree } from '../../../../packages/ui-dom/src/table-of-contents'
import { headerTree } from '../../../../packages/ui-dom/src/header'
import { announcementBannerTree } from '../../../../packages/ui-dom/src/announcement-banner'
import { truncatedTextTree } from '../../../../packages/ui-dom/src/truncated-text'
import { drillDownMenuTree } from '../../../../packages/ui-dom/src/drill-down-menu'
import { phoneInputTree } from '../../../../packages/ui-dom/src/phone-input'
import { citationTree } from '../../../../packages/ui-dom/src/citation'
import { cameraCaptureTree } from '../../../../packages/ui-dom/src/camera-capture'
import { listDetailTree } from '../../../../packages/ui-dom/src/list-detail'
import { logTree } from '../../../../packages/ui-dom/src/log'
import { alphabetIndexTree } from '../../../../packages/ui-dom/src/alphabet-index'
import { messageThreadTree } from '../../../../packages/ui-dom/src/message-thread'
import { animatedImageTree } from '../../../../packages/ui-dom/src/animated-image'
import { linkCardTree } from '../../../../packages/ui-dom/src/link-card'
import { wheelPickerTree } from '../../../../packages/ui-dom/src/wheel-picker'
import { reasoningDisclosureTree } from '../../../../packages/ui-dom/src/reasoning-disclosure'
import { timePickerTree } from '../../../../packages/ui-dom/src/time-picker'
import { timeRangePickerTree } from '../../../../packages/ui-dom/src/time-range-picker'
import { yearPickerTree } from '../../../../packages/ui-dom/src/year-picker'
import { yearRangePickerTree } from '../../../../packages/ui-dom/src/year-range-picker'
import { weekCalendarTree } from '../../../../packages/ui-dom/src/week-calendar'
import { weekPickerTree } from '../../../../packages/ui-dom/src/week-picker'
import { cascaderTree } from '../../../../packages/ui-dom/src/cascader'
import { storiesTree } from '../../../../packages/ui-dom/src/stories'
import { directionProviderTree } from '../../../../packages/ui-core/src/direction'

/** The ids whose server HTML tree is their primitive's `<camel id>Tree` (BN-626). */
export const trees: Record<string, PartTree> = {
  'loading-overlay': loadingOverlayTree,
  'rolling-number': rollingNumberTree,
  stories: storiesTree,
  'zoomable-view': zoomableViewTree,
  accordion: accordionTree,
  'alert-dialog': alertDialogTree,
  'angle-slider': angleSliderTree,
  autocomplete: autocompleteTree,
  avatar: avatarTree,
  breadcrumb: breadcrumbTree,
  button: buttonTree,
  carousel: carouselTree,
  checkbox: checkboxTree,
  'checkbox-group': checkboxGroupTree,
  clipboard: clipboardTree,
  collapsible: collapsibleTree,
  'color-picker': colorPickerTree,
  'color-swatch': colorSwatchTree,
  'color-swatch-picker': colorSwatchPickerTree,
  combobox: comboboxTree,
  composite: compositeTree,
  'context-menu': contextMenuTree,
  'csp-provider': cspProviderTree,
  'currency-input': currencyInputTree,
  'data-table': dataTableTree,
  treegrid: treegridTree,
  dialog: dialogTree,
  drawer: drawerTree,
  editable: editableTree,
  field: fieldTree,
  fieldset: fieldsetTree,
  'file-upload': fileUploadTree,
  'floating-panel': floatingPanelTree,
  'focus-trap': focusTrapTree,
  form: formTree,
  'emoji-picker': emojiPickerTree,
  'grid-list': gridListTree,
  'image-cropper': imageCropperTree,
  'infinite-scroll': infiniteScrollTree,
  input: inputTree,
  'json-tree-view': jsonTreeViewTree,
  listbox: listboxTree,
  'live-announcer': liveAnnouncerTree,
  marquee: marqueeTree,
  'masked-input': maskedInputTree,
  'payment-card': paymentCardTree,
  'media-player': mediaPlayerTree,
  'mention-input': mentionInputTree,
  'token-field': tokenFieldTree,
  menu: menuTree,
  menubar: menubarTree,
  meter: meterTree,
  'meter-group': meterGroupTree,
  'navigation-menu': navigationMenuTree,
  'number-field': numberFieldTree,
  'otp-field': otpFieldTree,
  'overflow-list': overflowListTree,
  pagination: paginationTree,
  'password-input': passwordInputTree,
  popconfirm: popconfirmTree,
  popover: popoverTree,
  presence: presenceTree,
  'preview-card': previewCardTree,
  progress: progressTree,
  'progress-group': progressGroupTree,
  'qr-code': qrCodeTree,
  'agent-avatar': agentAvatarTree,
  radio: radioTree,
  'radio-group': radioGroupTree,
  rating: ratingTree,
  'rating-display': ratingDisplayTree,
  'scroll-area': scrollAreaTree,
  'search-field': searchFieldTree,
  'search-highlight': searchHighlightTree,
  'segment-group': segmentGroupTree,
  select: selectTree,
  separator: separatorTree,
  'signature-pad': signaturePadTree,
  'skip-nav-link': skipNavLinkTree,
  slider: sliderTree,
  'sortable-list': sortableListTree,
  repeater: repeaterTree,
  splitter: splitterTree,
  spotlight: spotlightTree,
  stepper: stepperTree,
  switch: switchTree,
  tabs: tabsTree,
  'tag-group': tagGroupTree,
  'tags-input': tagsInputTree,
  'textarea-autosize': textareaAutosizeTree,
  timer: timerTree,
  toast: toastTree,
  toggle: toggleTree,
  'toggle-group': toggleGroupTree,
  toolbar: toolbarTree,
  tooltip: tooltipTree,
  tour: tourTree,
  'transfer-list': transferListTree,
  tree: treeTree,
  'tree-select': treeSelectTree,
  'visually-hidden': visuallyHiddenTree,
  'date-field': dateFieldTree,
  'time-field': timeFieldTree,
  'duration-field': durationFieldTree,
  sidebar: sidebarTree,
  lightbox: lightboxTree,
  'calendar-heatmap': calendarHeatmapTree,
  'prompt-input': promptInputTree,
  'image-compare': imageCompareTree,
  'availability-grid': availabilityGridTree,
  'bottom-navigation': bottomNavigationTree,
  'voice-recorder': voiceRecorderTree,
  'inline-completion': inlineCompletionTree,
  'swipe-actions': swipeActionsTree,
  'section-nav': sectionNavTree,
  sticky: stickyTree,
  'save-bar': saveBarTree,
  'table-of-contents': tableOfContentsTree,
  header: headerTree,
  'announcement-banner': announcementBannerTree,
  'drill-down-menu': drillDownMenuTree,
  'link-card': linkCardTree,
  'wheel-picker': wheelPickerTree,
  'reasoning-disclosure': reasoningDisclosureTree,
  'animated-image': animatedImageTree,
  'phone-input': phoneInputTree,
  citation: citationTree,
  'camera-capture': cameraCaptureTree,
  'list-detail': listDetailTree,
  log: logTree,
  'alphabet-index': alphabetIndexTree,
  'message-thread': messageThreadTree,
  'truncated-text': truncatedTextTree,
  'time-picker': timePickerTree,
  'time-range-picker': timeRangePickerTree,
  'date-time-field': dateTimeFieldTree,
  'month-field': monthFieldTree,
  'year-field': yearFieldTree,
  calendar: calendarTree,
  'range-calendar': rangeCalendarTree,
  'month-calendar': monthCalendarTree,
  'month-range-calendar': monthRangeCalendarTree,
  'year-calendar': yearCalendarTree,
  'year-range-calendar': yearRangeCalendarTree,
  'date-picker': datePickerTree,
  'date-range-picker': dateRangePickerTree,
  'month-picker': monthPickerTree,
  'month-range-picker': monthRangePickerTree,
  'year-picker': yearPickerTree,
  'year-range-picker': yearRangePickerTree,
  'week-calendar': weekCalendarTree,
  'week-picker': weekPickerTree,
  cascader: cascaderTree,
  'direction-provider': directionProviderTree,
}
