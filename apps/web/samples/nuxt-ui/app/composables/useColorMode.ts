import { useColorMode as useVueUseColorMode, useLocalStorage } from "@vueuse/core"
import { computed } from "vue"

type Preference = "system" | "light" | "dark"

export const COLOR_MODE_KEY = "nuxt-color-mode"

export const useColorMode = () => {
  const preference = useLocalStorage<Preference>(COLOR_MODE_KEY, "system")
  const { system } = useVueUseColorMode({
    storageRef: computed({
      get: () => (preference.value === "system" ? "auto" : preference.value),
      set: (value) => {
        preference.value = value === "auto" ? "system" : value
      },
    }),
  })

  return {
    get preference() {
      return preference.value
    },
    set preference(value: Preference) {
      preference.value = value
    },
    get value() {
      return preference.value === "system" ? system.value : preference.value
    },
    forced: false,
  }
}
