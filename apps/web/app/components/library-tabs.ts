import { choose, listenToTabs } from "../utils/tabs.ts"

/** A choice of library in one example holds for every example of the page; the chosen block stays where it is on the screen. */
export default () =>
  listenToTabs((tab) => {
    const top = tab.getBoundingClientRect().top
    for (const same of document.querySelectorAll<HTMLElement>(`[data-library="${tab.dataset.library}"]`))
      if (same !== tab) choose(same)
    scrollBy({ top: tab.getBoundingClientRect().top - top, behavior: "instant" })
  })
