import type { Variant } from "../article.ts"

/** The exports of one package, closer together, with a field that filters their list. */
export const apiPage = (): Variant => ({
  className: "api",
  tocTitle: "Exports",
  rail: `<label class="tf"><span>Filter exports</span><input type="search" data-toc-filter autocomplete="off" spellcheck="false"></label>`,
})
