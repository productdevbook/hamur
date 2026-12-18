/** The option that gives a collection a search index: `cms.search.collections` where its entry of the loaders is `false`, as its rows are read at run time. */
export const searchOption = (loader: unknown): string =>
  loader === false ? "cms.search.collections" : "content.search.collections"
