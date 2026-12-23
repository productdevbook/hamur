/** The caps a reader can put on the drawing of a key. */
export const CAPS = [
  { id: 'bare', label: 'No cap', text: 'Nothing: the parts have no CSS' },
  { id: 'mono', label: 'Square', text: 'Your CSS, square' },
  { id: 'soft', label: 'Round', text: 'Your CSS, round' },
  { id: 'kit', label: 'Styled layer', text: 'The styled layer' },
] as const

export type CapId = (typeof CAPS)[number]['id']
