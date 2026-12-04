import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  ;(window as { __k54SetLocale?: (code: string) => Promise<void> }).__k54SetLocale = (code) =>
    (app as unknown as { i18n: { setLocale(code: string): Promise<void> } }).i18n.setLocale(code)
})
