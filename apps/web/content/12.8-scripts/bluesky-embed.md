# `blueskyEmbed`

The `blueskyEmbed` registry script. It loads `https://embed.bsky.app/static/embed.js` for the input of the example. Call `useScriptBlueskyEmbed(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.blueskyEmbed` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.blueskyEmbed` |
| Function | `useScriptBlueskyEmbed` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://embed.bsky.app/static/embed.js` |
| Hosts | `embed.bsky.app`, `public.api.bsky.app` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/bluesky-embed.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptBlueskyEmbed`: a wrong value stops the build with a message that starts with `scripts.registry.blueskyEmbed`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
