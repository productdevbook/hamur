import colors from "@nuxt/ui/runtime/plugins/colors.js"
import icons from "@nuxt/ui/runtime/vue/plugins/icons.js"
import { useHead } from "@hamur/adapter-vue"
import { COLOR_MODE_KEY } from "../composables/useColorMode.ts"

const addIcons = (icons as unknown as { install: () => void }).install
const addColors = colors as unknown as () => Promise<void>

addIcons()

/** The colors, icons and color mode that Nuxt UI's Nuxt module sets up; a root component calls it once. */
export const useNuxtUi = () => {
  void addColors()
  useHead({
    script: [
      {
        tagPriority: "critical",
        innerHTML: `try{var m=localStorage.getItem("${COLOR_MODE_KEY}");document.documentElement.classList.add(m==="dark"||m!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch(e){}`,
      },
    ],
  })
}
