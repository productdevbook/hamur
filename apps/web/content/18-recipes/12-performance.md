# Performance

Goal: send less script and make fewer requests, and measure it before and after.

1. Measure what ships. `hamur build --analyze=html` writes a treemap of each client chunk to `.hamur/analyze/`, and `json` writes the numbers. Look for a large module that every page loads.

@include samples/recipes/performance.sh

2. Hydrate a heavy part late. `defineLazyHydrationComponent` renders on the server as usual and loads its chunk and hydrates only when its trigger fires: `"visible"`, `"idle"`, `"interaction"`, a media query or a timer. Until then its server HTML stays as it is and no script for it is requested:

@include samples/recipes/react/Performance.tsx

3. Ship none for what does not change. A page that needs no interaction can be a [server-only page](/islands-and-streaming), and a page with a few interactive parts can be an island page, which hydrates only those parts.
4. Cache what you can. `swr` and `isr` route rules keep rendered pages; [Caching and ISR](/caching-and-isr) says which to take. A page that is the same for everyone can be prerendered and cost nothing per request.
5. Let `Link` prefetch. By default a link loads the page's script and its data on hover or focus, so the click finds them ready ([Navigation](/navigation)). Images and fonts have their own modules that size, compress and preload: [Image](/image) and [Fonts](/fonts).

See also: [Rendering modes](/rendering-modes), [Build output](/build-output).
