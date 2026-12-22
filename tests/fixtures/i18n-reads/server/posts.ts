import { useTranslation } from "@hamur/i18n/server"
import { defineHandler, std, type HamurEvent } from "hamur/server"

const localeOf = async (event: HamurEvent) => (await useTranslation(event)).locale.code

const WORDS: Record<string, { menu: string; post: string }> = {
  en: { menu: "Menu", post: "Post" },
  fr: { menu: "Carte", post: "Article" },
}

export const getMenu = defineHandler({
  method: "GET",
  input: std.object({ locale: std.optional(std.string()) }),
  handler: async ({ locale }, { event }) => ({ title: WORDS[locale ?? (await localeOf(event))]!.menu }),
})

export const getPost = defineHandler({
  method: "GET",
  input: std.object({ id: std.string(), locale: std.optional(std.string()) }),
  handler: async ({ id, locale }, { event }) => ({ title: `${WORDS[locale ?? (await localeOf(event))]!.post} ${id}` }),
})

/** Answers in the locale of the request, whatever the page's is. */
export const getNotice = defineHandler({
  method: "GET",
  handler: async (_input, { event }) => ({ locale: await localeOf(event) }),
})
