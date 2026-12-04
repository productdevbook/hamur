import { h, onMounted } from "vue"
import { useI18n } from "../vue.ts"

export const mounts: number[] = []

export const Page = {
  setup() {
    const { t, locale, localePath, switchLocalePath } = useI18n()
    onMounted(() => void mounts.push(1))
    return () => {
      const current = locale.value
      return h(
        "p",
        [
          t("home.hello", { name: "Ada" }),
          current.code,
          current.language,
          current.dir,
          current.locales.length,
          localePath("/about"),
          switchLocalePath("ar"),
        ].join("|"),
      )
    }
  },
}
