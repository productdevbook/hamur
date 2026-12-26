function isFiniteAnimation(animation: Animation) {
  const iterations = animation.effect?.getComputedTiming?.().iterations
  return iterations !== Infinity
}

/**
 * Whether `whenAnimationsFinished` waits for the element at all. Without an element, without the
 * Web Animations API, or with animations disabled, it calls back at once, so an adapter can treat
 * the exit as already finished.
 */
export function canAwaitAnimations(element: HTMLElement | null): element is HTMLElement {
  return (
    element != null &&
    typeof element.getAnimations === 'function' &&
    !(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED
  )
}

/** Runs `callback` once the element's animations finish, including replacement animations. */
export function whenAnimationsFinished(
  element: HTMLElement,
  callback: () => void,
  signal: AbortSignal | null = null,
) {
  if (!canAwaitAnimations(element)) {
    callback()
    return
  }

  const exec = () => {
    const finished = element
      .getAnimations()
      .filter(isFiniteAnimation)
      .map((animation) => animation.finished)
    Promise.all(finished).then(
      () => {
        if (!signal?.aborted) {
          callback()
        }
      },
      () => {
        if (!signal?.aborted) {
          exec()
        }
      },
    )
  }

  requestAnimationFrame(exec)
}

export * from './button'
export { getControlById, handleLabelInteraction, warnOnLabelMismatch } from './label'
export * from './filter'
export * from './avatar'
export * from './checkbox'
export * from './radio'
export * from './radioGroup'
export * from './radio-group'
export * from './roving-focus'
export * from './toggle-group'
export * from './toolbar'
export * from './collapsible'
export * from './accordion'
export * from './field'
export * from './media-query'
export * from './color-mode'
export * from './color-mode-prehydration'
export * from './carousel-controls'
export * from './carousel'
export * from './carousel-prehydration'
export * from './stories'
export * from './splitter'
export * from './press-and-hold'
export * from './number-field'
export * from './slider'
export * from './angle-slider'
export * from './clipboard'
export * from './qr-code'
export * from './agent-avatar'
export * from './timer'
export * from './floating-panel'
export * from './marquee'
export * from './scheduler'
export * from './scheduler-primitive'
export * from './segment-group'
export * from './segment-group-prehydration'
export * from './media-player'
export * from './mention-input'
export * from './text-suggestions'
export * from './token-field'
export * from './transfer-list'
export * from './transfer-list-primitive'
export * from './sortable-list'
export * from './repeater'
export * from './json-tree-view'
export * from './infinite-scroll'
export * from './follow'
export * from './scroll-anchor'
export * from './log'
export * from './log-prehydration'
export * from './reasoning-disclosure'
export * from './message-thread'
export * from './message-thread-prehydration'
export * from './overflow-list'
export * from './skip-nav-link'
export * from './live-announcer'
export * from './hotkeys'
export * from './presence'
export { popoverPrimitive, popoverTags } from './popover'
export { tourPrimitive, tourTags } from './tour-primitive'
export { mediaPlayerPrimitive, mediaPlayerTags } from './media-player-primitive'
export * from './popconfirm'
export * from './citation'
export * from './spotlight'
export { getLiveRegionText } from './live-status'
export * from './overflow-list-prehydration'
export * from './slider-prehydration'
export * from './otp-field'
export * from './tabs'
export * from './tabs-prehydration'
export * from './scroll-area'
export * from './scrollable'
export * from './swipe-dismiss'
export * from './swipe-selection'
export * from './drawer-touch'
export * from './drawer-viewport'
export * from './drawer-virtual-keyboard'
export * from './toast'
export * from './navigation-menu'
export * from './select'
export * from './combobox'
export * from './combobox-primitive'
export * from './autocomplete'
export * from './listbox'
export * from './calendar'
export * from './calendar-primitive'
export * from './range-calendar'
export * from './month-calendar'
export * from './month-range-calendar'
export * from './year-calendar'
export * from './year-range-calendar'
export * from './dateField'
export * from './segment-field'
export * from './date-field'
export * from './time-field'
export * from './duration-field'
export * from './date-time-field'
export * from './month-field'
export * from './year-field'
export * from './datePicker'
export * from './picker-primitive'
export * from './date-picker'
export * from './date-range-picker'
export * from './month-picker'
export * from './month-range-picker'
export * from './year-picker'
export * from './year-range-picker'
export * from './time-picker-primitive'
export * from './time-picker'
export * from './time-range-picker'
export * from './weekCalendar'
export * from './weekPicker'
export * from './week-calendar'
export * from './week-picker'
export * from './breadcrumb'
export * from './availability-grid'
export * from './bottom-navigation'
export * from './scroll-settled'
export * from './active-section'
export * from './alphabet-index'
export * from './insert-text'
export * from './inline-completion'
export * from './camera-capture'
export * from './announcement-banner'
export * from './announcement-banner-prehydration'
export * from './drill-down-menu'
export * from './section-nav'
export * from './section-nav-prehydration'
export * from './scroll-direction'
export * from './sticky-layers'
export * from './sticky'
export * from './header'
export * from './link-card'
export * from './wheel-picker'
export * from './wheel-picker-prehydration'
export * from './loading-overlay'
export * from './save-bar'
export * from './rolling-number'
export * from './swipe-actions'
export * from './animated-image'
export * from './list-detail'
export * from './temporary-focus'
export * from './table-of-contents'
export * from './overflow-measurer'
export * from './truncated-text'
export * from './pagination'
export * from './rating'
export * from './file-upload'
export * from './colorPicker'
export * from './color-swatch'
export * from './color-swatch-picker'
export * from './tree'
export * from './tree-select'
export * from './grid-list'
export * from './data-table'
export * from './data-table-primitive'
export * from './treegrid'
export * from './treegrid-primitive'
export * from './stepper'
export * from './password-input'
export * from './search-field'
export * from './bound-root'
export * from './field-boundary'
export * from './text-walk'
export * from './highlight-registry'
export * from './scroll-range'
export * from './reveal'
export * from './search-highlight'
export * from './emoji-picker'
export * from './masked-input'
export * from './formatted-input'
export * from './payment-card'
export * from './currency-input'
export * from './phone-input'
export * from './textarea-autosize'
export * from './image-cropper'
export * from './zoomable-view'
export * from './tag-list'
export * from './tags-input'
export * from './tag-group'
export * from './tour'
export * from './editable'
export * from './cascader'
export * from './signature-pad'
export * from './hold-or-latch'
export * from './voice-recorder'
export * from './focus-trap'
export * from './composite'
export * from './virtualizer'
export * from './virtualizer-host'
export * from './primitive'
export { createPopup, popupHost, popupState } from './popups/popup'
export type { Popup, PopupConfig, PopupHost } from './popups/popup'
export * from './popups/popup-presets'
export * from './popups/popup-features'
export { createOpenSteps } from './popups/popup-steps'
export type { OpenDetails, OpenPath, OpenPathHost, OpenStatus } from './popups/popup-steps'
export { getLayers } from './popups/layers'
export type { PopupLayer } from './popups/layers'
export * from './checkbox-group'
export { agentTools, createAgent, createPageReader, registerTools } from './agent/index'
export type {
  Agent,
  AgentEntry,
  AgentPart,
  AgentPage,
  AgentQuery,
  AgentResult,
  AgentStep,
  AgentStepResult,
  AllowRequest,
  CreateAgentOptions,
  RegisterToolsOptions,
  ToolAllowRequest,
} from './agent/index'
