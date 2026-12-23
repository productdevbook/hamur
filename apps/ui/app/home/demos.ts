/** The live parts over the home page's keyboard, by their docs id. */
export const DEMOS = ['menu', 'slider', 'switch', 'select', 'tabs', 'dialog'] as const
export type Demo = (typeof DEMOS)[number]
