# Registry scripts

44 scripts have a typed input, a default trigger and a page of their own. Each is a `useScript<Name>` function in every adapter and a key of `scripts.registry`. The pages and this table are written from the entries by `scripts/registry-pages.ts`; a test fails when one is out of date or missing.

| Script | Function | Input keys | Default trigger | Bundle | Proxy |
|---|---|---|---|---|---|
| [`googleAnalytics`](/scripts/google-analytics) | `useScriptGoogleAnalytics` | `id`, `l` | `client` | yes | yes |
| [`googleTagManager`](/scripts/google-tag-manager) | `useScriptGoogleTagManager` | `id`, `l`, `auth`, `preview` | `client` | yes | no |
| [`plausibleAnalytics`](/scripts/plausible-analytics) | `useScriptPlausibleAnalytics` | `domain`, `extensions`, `apiHost` | `client` | yes | yes |
| [`umamiAnalytics`](/scripts/umami-analytics) | `useScriptUmamiAnalytics` | `websiteId`, `hostUrl`, `domains` | `client` | yes | yes |
| [`fathomAnalytics`](/scripts/fathom-analytics) | `useScriptFathomAnalytics` | `site`, `spa`, `honorDNT` | `client` | no | no |
| [`cloudflareWebAnalytics`](/scripts/cloudflare-web-analytics) | `useScriptCloudflareWebAnalytics` | `token`, `spa` | `client` | yes | no |
| [`vercelAnalytics`](/scripts/vercel-analytics) | `useScriptVercelAnalytics` | `mode`, `debug` | `client` | no | no |
| [`posthog`](/scripts/posthog) | `useScriptPosthog` | `apiKey`, `region`, `apiHost`, `config` | `client` | no | no |
| [`matomoAnalytics`](/scripts/matomo-analytics) | `useScriptMatomoAnalytics` | `matomoUrl`, `siteId`, `trackerUrl` | `client` | no | no |
| [`clarity`](/scripts/clarity) | `useScriptClarity` | `id` | `client` | no | no |
| [`hotjar`](/scripts/hotjar) | `useScriptHotjar` | `id`, `sv` | `client` | no | no |
| [`metaPixel`](/scripts/meta-pixel) | `useScriptMetaPixel` | `id` | `client` | yes | no |
| [`stripe`](/scripts/stripe) | `useScriptStripe` | none | `client` | no | no |
| [`intercom`](/scripts/intercom) | `useScriptIntercom` | `appId`, `apiBase` | `manual` | no | no |
| [`crisp`](/scripts/crisp) | `useScriptCrisp` | `id` | `manual` | no | no |
| [`youtubePlayer`](/scripts/youtube-player) | `useScriptYoutubePlayer` | none | `manual` | no | no |
| [`vimeoPlayer`](/scripts/vimeo-player) | `useScriptVimeoPlayer` | none | `manual` | no | no |
| [`googleMaps`](/scripts/google-maps) | `useScriptGoogleMaps` | `apiKey`, `libraries`, `language`, `region` | `manual` | no | no |
| [`googleRecaptcha`](/scripts/google-recaptcha) | `useScriptGoogleRecaptcha` | `siteKey`, `version`, `hl` | `manual` | no | no |
| [`ahrefsAnalytics`](/scripts/ahrefs-analytics) | `useScriptAhrefsAnalytics` | `key` | `client` | no | no |
| [`bingUet`](/scripts/bing-uet) | `useScriptBingUet` | `id` | `client` | no | no |
| [`blueskyEmbed`](/scripts/bluesky-embed) | `useScriptBlueskyEmbed` | none | `manual` | no | no |
| [`calendly`](/scripts/calendly) | `useScriptCalendly` | none | `manual` | no | no |
| [`databuddy`](/scripts/databuddy) | `useScriptDatabuddy` | `clientId` | `client` | no | no |
| [`googleAdsense`](/scripts/google-adsense) | `useScriptGoogleAdsense` | `client` | `client` | no | no |
| [`googleSignIn`](/scripts/google-sign-in) | `useScriptGoogleSignIn` | `clientId` | `manual` | no | no |
| [`instagramEmbed`](/scripts/instagram-embed) | `useScriptInstagramEmbed` | none | `manual` | no | no |
| [`leaflet`](/scripts/leaflet) | `useScriptLeaflet` | `version` | `manual` | yes | no |
| [`lemonSqueezy`](/scripts/lemon-squeezy) | `useScriptLemonSqueezy` | none | `manual` | no | no |
| [`linkedinInsight`](/scripts/linkedin-insight) | `useScriptLinkedinInsight` | `id` | `client` | no | no |
| [`maplibre`](/scripts/maplibre) | `useScriptMaplibre` | `version` | `manual` | yes | no |
| [`mixpanel`](/scripts/mixpanel) | `useScriptMixpanel` | `token`, `apiHost` | `client` | yes | yes |
| [`npm`](/scripts/npm) | `useScriptNpm` | `packageName`, `file`, `version`, `registry` | `client` | yes | no |
| [`paypal`](/scripts/paypal) | `useScriptPaypal` | `clientId`, `currency`, `components` | `manual` | no | no |
| [`redditPixel`](/scripts/reddit-pixel) | `useScriptRedditPixel` | `id` | `client` | no | no |
| [`rybbit`](/scripts/rybbit) | `useScriptRybbit` | `siteId`, `host` | `client` | no | no |
| [`segment`](/scripts/segment) | `useScriptSegment` | `writeKey` | `client` | yes | no |
| [`snapchatPixel`](/scripts/snapchat-pixel) | `useScriptSnapchatPixel` | `id` | `client` | no | no |
| [`speedcurve`](/scripts/speedcurve) | `useScriptSpeedcurve` | `id` | `client` | no | no |
| [`tiktokPixel`](/scripts/tiktok-pixel) | `useScriptTiktokPixel` | `id` | `client` | no | no |
| [`tawk`](/scripts/tawk) | `useScriptTawk` | `propertyId`, `widgetId` | `manual` | no | no |
| [`usercentrics`](/scripts/usercentrics) | `useScriptUsercentrics` | `id` | `client` | no | no |
| [`xEmbed`](/scripts/x-embed) | `useScriptXEmbed` | none | `manual` | no | no |
| [`xPixel`](/scripts/x-pixel) | `useScriptXPixel` | `id` | `client` | no | no |
