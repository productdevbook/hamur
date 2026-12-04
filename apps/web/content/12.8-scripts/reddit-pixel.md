# `redditPixel`

The `redditPixel` registry script. It loads `https://www.redditstatic.com/ads/pixel.js` for the input of the example. Call `useScriptRedditPixel(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.redditPixel` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.redditPixel` |
| Function | `useScriptRedditPixel` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://www.redditstatic.com/ads/pixel.js` |
| Hosts | `www.redditstatic.com`, `pixel-config.reddit.com`, `alb.reddit.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/reddit-pixel.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptRedditPixel`: a wrong value stops the build with a message that starts with `scripts.registry.redditPixel`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
