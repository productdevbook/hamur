import { defineMiddleware, defineServer } from "hamur/server"
import { i18nRedirect } from "@hamur/i18n/server"

const localeRedirect = defineMiddleware(({ event }) => i18nRedirect(event, "all"))

export default defineServer({ middleware: [localeRedirect] })
