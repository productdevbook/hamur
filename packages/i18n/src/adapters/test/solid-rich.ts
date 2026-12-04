import { useI18n } from "../solid.ts"

export const BoldPage = () => useI18n().t.rich("home.bold", { name: "Ada" }, { b: (chunks) => ["[", chunks, "]"] })

export const PlainPage = () => useI18n().t.rich("home.bold", { name: "Ada" }, {})
