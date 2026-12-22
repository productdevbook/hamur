import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  Object.assign(globalThis, {
    setLocale: (code: string) =>
      (app as unknown as { i18n: { setLocale(code: string): Promise<void> } }).i18n.setLocale(code),
  })
})
