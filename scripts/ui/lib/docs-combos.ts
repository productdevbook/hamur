const THEMES = ['dark', 'light'] as const

/** The default docs run: each page in full at 1440 dark, layout and axe at 390 light; `--all` takes every width in both themes. */
export function docsCombos(widths: number[], all: boolean) {
  if (all) return widths.flatMap((width) => THEMES.map((theme) => [width, theme] as const))
  return [
    [1440, 'dark'],
    [390, 'light'],
  ] as const
}
