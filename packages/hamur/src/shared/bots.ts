/** One bot: a pattern for `RegExp` (matched without case) and whether the bot reads `<head>` once without running script. */
export interface BotEntry {
  pattern: string
  htmlLimited: boolean
}

const limited = (pattern: string): BotEntry => ({ pattern, htmlLimited: true })
const other = (pattern: string): BotEntry => ({ pattern, htmlLimited: false })

/** The one bot table of the core; `isBot` of `getUserAgent` and `HTML_LIMITED_BOTS` both read it. */
export const BOTS: readonly BotEntry[] = [
  limited("facebookexternalhit"),
  limited("facebookcatalog"),
  limited("Twitterbot"),
  limited("LinkedInBot"),
  limited("Slackbot"),
  limited("Discordbot"),
  limited("WhatsApp"),
  limited("TelegramBot"),
  limited("SkypeUriPreview"),
  limited("redditbot"),
  limited("Pinterestbot"),
  limited("vkShare"),
  limited("Embedly"),
  limited("quora link preview"),
  limited("bingbot"),
  limited("BingPreview"),
  limited("Applebot"),
  limited("DuckDuckBot"),
  limited("YandexBot"),
  limited("Baiduspider"),
  limited("Bytespider"),
  limited("Yeti"),
  limited("ia_archiver"),
  other("Googlebot"),
  other("Google-InspectionTool"),
  other("GoogleOther"),
  other("AdsBot-Google"),
  other("Mediapartners-Google"),
  other("APIs-Google"),
  other("Storebot-Google"),
  other("Google-Extended"),
  other("GPTBot"),
  other("ChatGPT-User"),
  other("OAI-SearchBot"),
  other("ClaudeBot"),
  other("Claude-Web"),
  other("anthropic-ai"),
  other("PerplexityBot"),
  other("CCBot"),
  other("Amazonbot"),
  other("AhrefsBot"),
  other("SemrushBot"),
  other("MJ12bot"),
  other("DotBot"),
  other("PetalBot"),
  other("Sogou"),
  other("Exabot"),
  other("Slurp"),
  other("HeadlessChrome"),
  other("Lighthouse"),
  other("python-requests"),
  other("Go-http-client"),
  other("^curl/"),
  other("^Wget/"),
  other("\\b(?:bot|crawler|spider)\\b"),
]

const compile = (entries: readonly BotEntry[]) => new RegExp(entries.map((entry) => entry.pattern).join("|"), "i")

/** link-preview and indexing bots that run no script and read `<head>` once, so their pages are buffered; not `Googlebot`. */
export const HTML_LIMITED_BOTS = compile(BOTS.filter((entry) => entry.htmlLimited))

const ANY_BOT = compile(BOTS)

/** Whether a `User-Agent` matches a bot of the table. */
export const isBotAgent = (ua: string): boolean => ANY_BOT.test(ua)
