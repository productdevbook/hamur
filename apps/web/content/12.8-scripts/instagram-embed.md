# `instagramEmbed`

The `instagramEmbed` registry script. It loads `https://www.instagram.com/embed.js` for the input of the example. Call `useScriptInstagramEmbed(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.instagramEmbed` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.instagramEmbed` |
| Function | `useScriptInstagramEmbed` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://www.instagram.com/embed.js` |
| Hosts | `www.instagram.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/instagram-embed.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptInstagramEmbed`: a wrong value stops the build with a message that starts with `scripts.registry.instagramEmbed`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
