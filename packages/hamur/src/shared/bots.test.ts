import { expect, test } from "bun:test"
import { BOTS, HTML_LIMITED_BOTS, isBotAgent } from "./bots.ts"

test("HTML_LIMITED_BOTS is the flagged entries and matches what it matched before the table", () => {
  expect(HTML_LIMITED_BOTS.source).toBe(
    "facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|SkypeUriPreview|redditbot|Pinterestbot|vkShare|Embedly|quora link preview|bingbot|BingPreview|Applebot|DuckDuckBot|YandexBot|Baiduspider|Bytespider|Yeti|ia_archiver",
  )
  expect(HTML_LIMITED_BOTS.flags).toBe("i")
  expect(BOTS.filter((entry) => entry.htmlLimited).length).toBe(23)
})

test("a bot that runs script is a bot but not html-limited", () => {
  expect(isBotAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true)
  expect(HTML_LIMITED_BOTS.test("Googlebot/2.1")).toBe(false)
  expect(isBotAgent("Twitterbot/1.0")).toBe(true)
})

test("a browser is not a bot", () => {
  expect(
    isBotAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    ),
  ).toBe(false)
  expect(isBotAgent("")).toBe(false)
})
