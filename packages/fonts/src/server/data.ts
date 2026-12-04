export interface FontData {
  src: string
  weight: string
  style: string
  format: string
}

export interface HamurFontFamilies {}

export type FontFamilyName = keyof HamurFontFamilies extends never ? string : Extract<keyof HamurFontFamilies, string>

/** `getFontData` over the table of the template `fonts/data`. */
export function createFontData(table: Record<string, FontData[]>): (family: FontFamilyName) => FontData[] {
  return (family) => {
    const faces = Object.hasOwn(table, family) ? table[family] : undefined
    if (!faces)
      throw new Error(`fonts: "${family}" is not a resolved family (${Object.keys(table).join(", ") || "none"})`)
    return faces.map((face) => ({ ...face }))
  }
}
