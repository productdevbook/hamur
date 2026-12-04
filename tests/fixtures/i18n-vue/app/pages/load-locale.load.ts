import type { Load } from "hamur/app"
import { useTranslation } from "@hamur/i18n/load"

export const load = (async (ctx) => ({ code: (await useTranslation(ctx)).locale.code })) satisfies Load
