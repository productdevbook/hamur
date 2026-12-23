/** Component folders with tests in all five neutral adapters. React uses its own upstream list. */
const common = [
  'separator,button,toggle,meter,progress,csp-provider,direction-provider,input,avatar,switch,checkbox,checkbox-group,radio,radio-group,field,fieldset,form,number-field,slider,collapsible,otp-field,toggle-group,toolbar,tabs,accordion,scroll-area',
  'popover,popconfirm,truncated-text,tooltip,preview-card',
  'dialog,alert-dialog,drawer,toast',
  'listbox,select,combobox,autocomplete',
  'menu,context-menu,menubar,navigation-menu,spotlight',
  'hotkeys,visually-hidden,skip-nav-link,sticky,header,loading-overlay,list-detail,rolling-number,save-bar,citation,alphabet-index,presence,live-announcer,clipboard,focus-trap,composite,qr-code,agent-avatar',
  'progress-group,meter-group,breadcrumb,pagination,segment-group,stepper,timer,overflow-list',
  'splitter,floating-panel,carousel,marquee,tour,media-player,camera-capture,sidebar,lightbox,calendar-heatmap,stories,availability-grid',
  'password-input,search-field,masked-input,currency-input,phone-input,textarea-autosize,editable,prompt-input,payment-card,inline-completion',
  'rating,rating-display,angle-slider,image-compare,bottom-navigation,search-highlight,table-of-contents,zoomable-view,announcement-banner,link-card,section-nav,drill-down-menu,animated-image,wheel-picker,color-mode,swipe-actions,color-swatch,color-swatch-picker,color-picker',
  'tag-group,tags-input,mention-input,token-field,signature-pad,voice-recorder,file-upload,image-cropper',
  'date-field,date-time-field,time-field,duration-field,month-field,year-field',
  'calendar,range-calendar,month-calendar,month-range-calendar,year-calendar,year-range-calendar,week-calendar',
  'date-picker,date-range-picker,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,week-picker,scheduler',
  'virtualizer,infinite-scroll,log,message-thread,reasoning-disclosure,sortable-list,repeater,grid-list,emoji-picker,transfer-list,data-table,treegrid',
  'tree,json-tree-view,tree-select,cascader',
].join(',')

const extended = `${common},calendar-views,date-picker-views,primitive,unstable-use-media-query,use-render`
const components = {
  vue: extended,
  svelte: extended,
  angular: extended,
  solid: `${extended},filter-dropdown`,
  web: common,
} as const

export function neutralEnv(adapter: keyof typeof components) {
  const ids = components[adapter].split(',')
  if (new Set(ids).size !== ids.length) throw new Error(`neutral-${adapter}: duplicate component`)
  return { NEUTRAL_COMPONENTS: components[adapter] }
}
