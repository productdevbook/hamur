# `youtubePlayer`

The `youtubePlayer` registry script. It loads `https://www.youtube.com/iframe_api` for the input of the example. Call `useScriptYoutubePlayer(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.youtubePlayer` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.youtubePlayer` |
| Function | `useScriptYoutubePlayer` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://www.youtube.com/iframe_api` |
| Hosts | `www.youtube.com`, `www.youtube-nocookie.com`, `i.ytimg.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/youtube-player.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptYoutubePlayer`: a wrong value stops the build with a message that starts with `scripts.registry.youtubePlayer`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
