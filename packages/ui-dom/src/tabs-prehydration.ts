import { getIndicatorPrehydrationScript } from './indicator-prehydration'

export const tabsIndicatorPrehydrationScript: string =
  /* @__PURE__ */ getIndicatorPrehydrationScript({
    container: '[role="tablist"]',
    find: 'e.querySelector("[data-active]")',
    marker: 'data-active',
    prefix: '--active-tab-',
  })
