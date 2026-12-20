/** What the benchmarks page measures, for the page and its load. */
export const METRICS = ['build', 'cold', 'install', 'home', 'posts', 'js'] as const
export type Metric = (typeof METRICS)[number]
/** The install size moves with a framework's releases only, so it has no line. */
export const TRENDS = ['build', 'cold', 'home', 'posts', 'js'] as const satisfies Metric[]
export type Trend = (typeof TRENDS)[number]
/** More is better. */
export const LONGER: readonly Metric[] = ['home', 'posts']
export const APPS = ['react', 'vue'] as const
export type App = (typeof APPS)[number]
