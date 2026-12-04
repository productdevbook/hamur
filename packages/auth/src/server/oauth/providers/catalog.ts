/** A provider preset's export name (`oauth<label>`), its secret config keys (each the text or `env("NAME")`) and its other config keys. */
export interface OAuthProviderEntry {
  label: string
  secrets: string[]
  keys: string[]
}

const client = ["clientId", "clientSecret"]

/** Apple's origin, for its endpoints and for the `originCheck` rule the module adds on an `oauthApple` route. */
export const APPLE_ORIGIN = "https://appleid.apple.com"

export const ATPROTO_METADATA_ROUTE = "/_hamur/auth/atproto/client-metadata.json"

export const OAUTH_PROVIDERS: Record<string, OAuthProviderEntry> = {
  github: { label: "GitHub", secrets: client, keys: [] },
  google: { label: "Google", secrets: client, keys: [] },
  microsoft: { label: "Microsoft", secrets: client, keys: ["tenant"] },
  apple: { label: "Apple", secrets: ["clientId", "privateKey"], keys: ["teamId", "keyId"] },
  discord: { label: "Discord", secrets: client, keys: [] },
  gitlab: { label: "GitLab", secrets: client, keys: ["baseURL"] },
  steam: { label: "Steam", secrets: [], keys: [] },
  atlassian: { label: "Atlassian", secrets: client, keys: [] },
  auth0: { label: "Auth0", secrets: client, keys: ["domain"] },
  authentik: { label: "Authentik", secrets: client, keys: ["domain"] },
  battledotnet: { label: "BattleDotNet", secrets: client, keys: [] },
  box: { label: "Box", secrets: client, keys: [] },
  dropbox: { label: "Dropbox", secrets: client, keys: [] },
  facebook: { label: "Facebook", secrets: client, keys: [] },
  gitea: { label: "Gitea", secrets: client, keys: ["baseURL"] },
  heroku: { label: "Heroku", secrets: client, keys: [] },
  keycloak: { label: "Keycloak", secrets: client, keys: ["serverURL", "realm"] },
  kick: { label: "Kick", secrets: client, keys: [] },
  line: { label: "Line", secrets: client, keys: [] },
  linear: { label: "Linear", secrets: client, keys: [] },
  linkedin: { label: "LinkedIn", secrets: client, keys: [] },
  mastodon: { label: "Mastodon", secrets: client, keys: ["baseURL"] },
  okta: { label: "Okta", secrets: client, keys: ["domain"] },
  ory: { label: "Ory", secrets: client, keys: ["domain"] },
  osu: { label: "Osu", secrets: client, keys: [] },
  paypal: { label: "PayPal", secrets: client, keys: [] },
  polar: { label: "Polar", secrets: client, keys: [] },
  riotgames: { label: "RiotGames", secrets: client, keys: [] },
  roblox: { label: "Roblox", secrets: client, keys: [] },
  salesforce: { label: "Salesforce", secrets: client, keys: ["baseURL"] },
  seznam: { label: "Seznam", secrets: client, keys: [] },
  slack: { label: "Slack", secrets: client, keys: [] },
  spotify: { label: "Spotify", secrets: client, keys: [] },
  twitch: { label: "Twitch", secrets: client, keys: [] },
  x: { label: "X", secrets: client, keys: [] },
  yandex: { label: "Yandex", secrets: client, keys: [] },
  zendesk: { label: "Zendesk", secrets: client, keys: ["subdomain"] },
  zitadel: { label: "Zitadel", secrets: client, keys: ["domain"] },
  azureb2c: { label: "AzureB2C", secrets: client, keys: ["tenant", "policy"] },
  cloudflare: { label: "Cloudflare", secrets: ["clientSecret"], keys: ["clientId", "teamName"] },
  cognito: { label: "Cognito", secrets: client, keys: ["domain"] },
  hubspot: { label: "HubSpot", secrets: client, keys: [] },
  instagram: { label: "Instagram", secrets: client, keys: [] },
  livechat: { label: "LiveChat", secrets: client, keys: [] },
  shopifyCustomer: { label: "ShopifyCustomer", secrets: client, keys: ["shopId"] },
  strava: { label: "Strava", secrets: client, keys: [] },
  tiktok: { label: "TikTok", secrets: client, keys: [] },
  vk: { label: "VK", secrets: ["clientId"], keys: [] },
  wechat: { label: "WeChat", secrets: client, keys: [] },
  workos: { label: "WorkOS", secrets: client, keys: [] },
  xsuaa: { label: "Xsuaa", secrets: client, keys: ["domain"] },
}

/** Every config key of a preset, as `auth.oauth.<name>` and its call take them. */
export function providerKeys(provider: string): string[] {
  const { secrets, keys } = OAUTH_PROVIDERS[provider]!
  return [...secrets, "redirectURL", ...keys]
}
