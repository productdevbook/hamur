/** What the benchmarks page measures, in its order, for the page and its read. */
export const NAVS = ['navSecond', 'navHover', 'navFirst'] as const
/** The page's charts, each a figure of its own; the two rates also show their p99 beside each name. */
export const CHARTS = [...NAVS, 'home', 'posts', 'cold', 'build', 'install', 'js'] as const
export type Chart = (typeof CHARTS)[number]
export const P99 = { home: 'homeP99', posts: 'postsP99' } as const
export const METRICS = [...CHARTS, 'homeP99', 'postsP99'] as const
export type Metric = (typeof METRICS)[number]
/** More is better. */
export const LONGER: readonly Metric[] = ['home', 'posts']
export const APPS = ['react', 'vue'] as const
export type App = (typeof APPS)[number]
