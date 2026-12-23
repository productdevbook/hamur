// Each of these decides where the text of a field breaks or how wide it runs.
export const TEXT_STYLE_PROPERTIES = [
  'direction',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'fontStretch',
  'fontVariant',
  'fontFeatureSettings',
  'fontVariationSettings',
  'fontKerning',
  'fontSizeAdjust',
  'lineHeight',
  'letterSpacing',
  'wordSpacing',
  'textIndent',
  'textTransform',
  'textRendering',
  'tabSize',
  'whiteSpace',
  'wordBreak',
  'overflowWrap',
] as const

export function copyStyle(
  source: CSSStyleDeclaration,
  target: HTMLElement,
  properties: readonly string[],
) {
  const from = source as unknown as Record<string, string | undefined>
  const to = target.style as unknown as Record<string, string>
  for (const property of properties) {
    const value = from[property]
    if (value !== undefined) to[property] = value
  }
}
