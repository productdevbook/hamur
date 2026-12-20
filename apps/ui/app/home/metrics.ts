/** What the benchmarks page measures, for the page and its load. */
export const NAVS = ['navFirst', 'navHover', 'navSecond'] as const
export type Nav = (typeof NAVS)[number]
/** The charts of the page, each a figure of its own; the two rates also show their p99 beside each name. */
export const CHARTS = ['build', 'cold', 'install', 'home', 'posts', 'js'] as const
export type Chart = (typeof CHARTS)[number]
export const P99 = { home: 'homeP99', posts: 'postsP99' } as const
export const METRICS = [
  ...NAVS,
  'build',
  'cold',
  'install',
  'home',
  'homeP99',
  'posts',
  'postsP99',
  'js',
] as const
export type Metric = (typeof METRICS)[number]
/** The install size moves with a framework's releases only, so it has no line. */
export const TRENDS = [
  ...NAVS,
  'build',
  'cold',
  'home',
  'homeP99',
  'posts',
  'postsP99',
  'js',
] as const satisfies Metric[]
export type Trend = (typeof TRENDS)[number]
/** More is better. */
export const LONGER: readonly Metric[] = ['home', 'posts']
export const APPS = ['react', 'vue'] as const
export type App = (typeof APPS)[number]
