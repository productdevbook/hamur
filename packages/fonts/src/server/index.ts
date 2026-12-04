/// <reference path="../env.d.ts" />
import "hamur/server-only"
import table from "#hamur/fonts/data"
import { createFontData } from "./data.ts"

export type { FontData, FontFamilyName, HamurFontFamilies } from "./data.ts"

export const fonts = table
export const getFontData = createFontData(table)
