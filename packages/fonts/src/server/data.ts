import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5706 } from "hamur/diagnostics/fonts/HAMUR_E5706"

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
    if (!faces) throw new DiagnosticError(HAMUR_E5706, { family, families: Object.keys(table).join(", ") || "none" })
    return faces.map((face) => ({ ...face }))
  }
}
