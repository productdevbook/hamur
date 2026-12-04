import { h } from "vue"
import { useI18n } from "../vue.ts"

export const BoldPage = {
  setup() {
    const { t } = useI18n()
    return () => h("p", t.rich("home.bold", { name: "Ada" }, { b: (chunks) => [h("b", chunks)] }))
  },
}

export const PlainPage = {
  setup() {
    const { t } = useI18n()
    return () => h("p", t.rich("home.bold", { name: "<script>" }, {}))
  },
}
