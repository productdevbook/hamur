export const HAMUR_E2090 = {
  code: "HAMUR_E2090",
  message: "{what} must be a Standard Schema",
} as const

export const HAMUR_E2091 = {
  code: "HAMUR_E2091",
  message: '{option} needs method "{method}"',
} as const

export const HAMUR_E2092 = {
  code: "HAMUR_E2092",
  message: "{option} cannot be used with {others}: {reason}",
} as const

export const HAMUR_E2093 = {
  code: "HAMUR_E2093",
  message: "{option} needs {route}",
} as const

export const HAMUR_E2105 = {
  code: "HAMUR_E2105",
  message: "{name} is not defined with defineHandler",
} as const

export const HAMUR_E2125 = {
  code: "HAMUR_E2125",
  message: "std.{builder} {option} must be {kind} (got {value})",
} as const

export const HAMUR_E2126 = {
  code: "HAMUR_E2126",
  message: "std.string pattern must {rule}",
} as const

export const HAMUR_E2127 = {
  code: "HAMUR_E2127",
  message: "std.{builder} {rule}",
} as const

export const HAMUR_E2128 = {
  code: "HAMUR_E2128",
  message: "std.{builder} {rule}",
} as const

export const HAMUR_E2129 = {
  code: "HAMUR_E2129",
  message: 'std: JSON Schema target "{target}" is not supported; use "{supported}"',
} as const

export const HAMUR_E2172 = {
  code: "HAMUR_E2172",
  message: "The {driver} storage driver needs {option}",
} as const

export const HAMUR_E2173 = {
  code: "HAMUR_E2173",
  message: "The {driver} storage driver's {option} must be {kind}",
} as const

export const HAMUR_E2174 = {
  code: "HAMUR_E2174",
  message: "The {driver} storage driver runs only on Cloudflare Workers ({missing} is not available)",
} as const

export const HAMUR_E2175 = {
  code: "HAMUR_E2175",
  message: "vercel-runtime-cache runs only on Vercel Functions",
} as const

export const HAMUR_E2176 = {
  code: "HAMUR_E2176",
  message: "The redis storage driver found no cloudflare:sockets",
} as const

export const HAMUR_E2177 = {
  code: "HAMUR_E2177",
  message: 'The {driver} storage driver found no {kind} binding "{binding}" in env{hint}',
} as const

export const HAMUR_E2178 = {
  code: "HAMUR_E2178",
  message: "The {driver} storage driver is closed (dispose was called)",
} as const

export const HAMUR_E2179 = {
  code: "HAMUR_E2179",
  message: "Invalid {driver} storage table name {table}",
} as const

export const HAMUR_E2180 = {
  code: "HAMUR_E2180",
  message: 'The azure-blob storage driver takes "accountKey" or "sasToken", not both',
} as const

export const HAMUR_E2181 = {
  code: "HAMUR_E2181",
  message: 'The azure-blob "accountKey" is not base64',
} as const

export const HAMUR_E2182 = {
  code: "HAMUR_E2182",
  message: '{what} "{key}" has a "." or ".." segment, which a URL cannot carry',
} as const

export const HAMUR_E2183 = {
  code: "HAMUR_E2183",
  message: "github {where} not found{hint}",
} as const

export const HAMUR_E2184 = {
  code: "HAMUR_E2184",
  message:
    'github tree of "{repo}" at "{ref}" is truncated by the API (over 100000 entries or 7 MB); set "dir" to a smaller directory{suffix}',
} as const

export const HAMUR_E2185 = {
  code: "HAMUR_E2185",
  message: 'The planetscale storage driver\'s "url" is not a URL (https://<username>:<password>@<host>)',
} as const

export const HAMUR_E2186 = {
  code: "HAMUR_E2186",
  message:
    'The planetscale storage driver needs an https:// or mysql:// url (http:// only for localhost; got "{protocol}" for host "{hostname}")',
} as const

export const HAMUR_E2187 = {
  code: "HAMUR_E2187",
  message:
    'The planetscale storage driver\'s "url" needs a username and a password (https://<username>:<password>@<host>)',
} as const

export const HAMUR_E2188 = {
  code: "HAMUR_E2188",
  message: "planetscale storage cannot write {value} as an integer",
} as const

export const HAMUR_E2189 = {
  code: "HAMUR_E2189",
  message: 'planetscale storage key {key} is too long: {size} bytes with a trailing "$", the limit is {limit}',
} as const

export const HAMUR_E2190 = {
  code: "HAMUR_E2190",
  message:
    "planetscale storage value of key {key} is too large: {size} bytes, the limit is {limit} (a statement is at most 64 MiB and a value is sent as hex, twice its size)",
} as const

export const HAMUR_E2191 = {
  code: "HAMUR_E2191",
  message: "planetscale storage: the row of {key} was removed while it was incremented",
} as const

export const HAMUR_E2192 = {
  code: "HAMUR_E2192",
  message: "BLOB_READ_WRITE_TOKEN is not a Vercel Blob read-write token (vercel_blob_rw_<store>_<secret>)",
} as const

export const HAMUR_E2193 = {
  code: "HAMUR_E2193",
  message:
    'The vercel-blob storage driver has no "access" option: it stores private blobs only, since a public blob is served from a CDN cache that cannot be bypassed and a read could miss the last write. Use @hamur/blob for public files',
} as const

export const HAMUR_E2194 = {
  code: "HAMUR_E2194",
  message: "Storage file {file} is not in the fs driver format",
} as const

export const HAMUR_E2195 = {
  code: "HAMUR_E2195",
  message: "Storage item {where} is not in the storage format",
} as const

export const HAMUR_E2196 = {
  code: "HAMUR_E2196",
  message: "netlify-blobs needs NETLIFY_BLOBS_CONTEXT (runs on Netlify)",
} as const

export const HAMUR_E2197 = {
  code: "HAMUR_E2197",
  message: "NETLIFY_BLOBS_CONTEXT is not the base64 JSON of an object with siteID and token",
} as const

export const HAMUR_E2198 = {
  code: "HAMUR_E2198",
  message: 'The netlify-blobs storage driver "name" must not contain forward slashes (got {name})',
} as const

export const HAMUR_E2199 = {
  code: "HAMUR_E2199",
  message: 'The netlify-blobs storage driver "name" is {bytes} bytes; Netlify Blobs allows at most {limit}',
} as const

export const HAMUR_E2200 = {
  code: "HAMUR_E2200",
  message: "netlify-blobs keys must not start with a forward slash",
} as const

export const HAMUR_E2201 = {
  code: "HAMUR_E2201",
  message: "netlify-blobs key is {bytes} bytes; Netlify Blobs allows at most {limit}",
} as const

export const HAMUR_E2202 = {
  code: "HAMUR_E2202",
  message: "netlify-blobs deployScoped needs a {field} in NETLIFY_BLOBS_CONTEXT",
} as const

export const HAMUR_E2203 = {
  code: "HAMUR_E2203",
  message: "netlify-blobs: {id} is not a valid Netlify deploy ID",
} as const

export const HAMUR_E2204 = {
  code: "HAMUR_E2204",
  message: '{whose} needs "layers", a list of at least one mount config',
} as const

export const HAMUR_E2205 = {
  code: "HAMUR_E2205",
  message: '{at} needs a "driver"',
} as const

export const HAMUR_E2206 = {
  code: "HAMUR_E2206",
  message: "{at} uses the driver {driver}, which this build does not include",
} as const

export const HAMUR_E2207 = {
  code: "HAMUR_E2207",
  message: "A storage key must be a string",
} as const

export const HAMUR_E2208 = {
  code: "HAMUR_E2208",
  message: "Invalid storage key {key}",
} as const

export const HAMUR_E2209 = {
  code: "HAMUR_E2209",
  message: "A storage key must not be empty",
} as const

export const HAMUR_E2210 = {
  code: "HAMUR_E2210",
  message: 'Storage key {key} ends in "$", which marks metadata',
} as const

export const HAMUR_E2211 = {
  code: "HAMUR_E2211",
  message: 'Storage prefix {prefix} ends in "$", which marks metadata',
} as const

export const HAMUR_E2212 = {
  code: "HAMUR_E2212",
  message: "prefixStorage prefix {prefix} is empty after normalization",
} as const

export const HAMUR_E2213 = {
  code: "HAMUR_E2213",
  message: 'prefixStorage prefix {prefix} ends in "$", which marks metadata',
} as const

export const HAMUR_E2214 = {
  code: "HAMUR_E2214",
  message: "ttl must be a positive number of seconds",
} as const

export const HAMUR_E2215 = {
  code: "HAMUR_E2215",
  message: "watch needs a function",
} as const

export const HAMUR_E2216 = {
  code: "HAMUR_E2216",
  message: "getKeys maxDepth must be a non-negative integer (got {got})",
} as const

export const HAMUR_E2217 = {
  code: "HAMUR_E2217",
  message: "setItemRaw takes a Uint8Array",
} as const

export const HAMUR_E2218 = {
  code: "HAMUR_E2218",
  message: "setMeta takes an object (got {got})",
} as const

export const HAMUR_E2219 = {
  code: "HAMUR_E2219",
  message: "{label}: setMeta of {key} needs an existing item",
} as const

export const HAMUR_E2220 = {
  code: "HAMUR_E2220",
  message: "increment needs an integer (got {got})",
} as const

export const HAMUR_E2221 = {
  code: "HAMUR_E2221",
  message: "increment needs a safe integer (got {got})",
} as const

export const HAMUR_E2222 = {
  code: "HAMUR_E2222",
  message: "{where} reads env {name}, which is not set",
} as const

export const HAMUR_E2223 = {
  code: "HAMUR_E2223",
  message: "{where} reads env {name}, which is {type}, not a string",
} as const

export const HAMUR_E2224 = {
  code: "HAMUR_E2224",
  message: '{where} must be a string or env("NAME")',
} as const

export const HAMUR_E2225 = {
  code: "HAMUR_E2225",
  message: 'storage {name} encrypt must be env("NAME"); a key in the config file ends up in the repository',
} as const

export const HAMUR_E2226 = {
  code: "HAMUR_E2226",
  message: "storage {name} encrypt takes at most {max} keys in env {key} (got {count})",
} as const

export const HAMUR_E2227 = {
  code: "HAMUR_E2227",
  message: "storage {name} encrypt needs env {key} (at least {min} characters)",
} as const

export const HAMUR_E2228 = {
  code: "HAMUR_E2228",
  message: "storage {name} layer {layer}: encrypt goes on the mount, not on a layer",
} as const

export const HAMUR_E2229 = {
  code: "HAMUR_E2229",
  message: "storage {name} cannot encrypt the {driver} driver: it reads files it did not write",
} as const

export const HAMUR_E2230 = {
  code: "HAMUR_E2230",
  message: "implementStorageDriver needs a function",
} as const

export const HAMUR_E2231 = {
  code: "HAMUR_E2231",
  message: "createStorageHandler: storage {name} has no driver to serve",
} as const

export const HAMUR_E2232 = {
  code: "HAMUR_E2232",
  message: "createStorageHandler needs authorize",
} as const

export const HAMUR_E2233 = {
  code: "HAMUR_E2233",
  message: "restoreSnapshot takes an object of keys to values",
} as const

export const HAMUR_E2234 = {
  code: "HAMUR_E2234",
  message:
    'signS3Request needs a "content-length" header for a stream body (S3 refuses a chunked upload): {method} {key}',
} as const

export const HAMUR_E2235 = {
  code: "HAMUR_E2235",
  message: "presign expiresIn must be 1 to {max} seconds (got {got})",
} as const

export const HAMUR_E2236 = {
  code: "HAMUR_E2236",
  message: "presignS3 contentLength must be a whole number of bytes (got {got})",
} as const

export const HAMUR_E2237 = {
  code: "HAMUR_E2237",
  message: 'presignS3 query cannot set "{name}": the X-Amz-* parameters are the signature\'s',
} as const

export const HAMUR_E2238 = {
  code: "HAMUR_E2238",
  message: "The redis storage driver url has a bad percent escape in its user or password",
} as const

export const HAMUR_E2239 = {
  code: "HAMUR_E2239",
  message: "The redis storage driver needs a redis:// or rediss:// url (got {got})",
} as const

export const HAMUR_E2240 = {
  code: "HAMUR_E2240",
  message: "The redis storage driver url has no host",
} as const

export const HAMUR_E2241 = {
  code: "HAMUR_E2241",
  message: 'The redis storage driver url path is a database number (got "/{path}")',
} as const

export const HAMUR_E2242 = {
  code: "HAMUR_E2242",
  message: "HAMUR_KEY must be 32 bytes of base64",
} as const

export const HAMUR_E2243 = {
  code: "HAMUR_E2243",
  message: "HAMUR_KEY holds at most {max} keys",
} as const

export const HAMUR_E2244 = {
  code: "HAMUR_E2244",
  message: "HAMUR_KEY is not set; run hamur create-key --env, or set it in the deployment",
} as const

export const HAMUR_E2245 = {
  code: "HAMUR_E2245",
  message: "{name} realm {problem}",
} as const

export const HAMUR_E2246 = {
  code: "HAMUR_E2246",
  message: "{name} verify must be a function",
} as const

export const HAMUR_E2247 = {
  code: "HAMUR_E2247",
  message: "{name} takes {{ {given} }} or {{ verify }}, not both",
} as const

export const HAMUR_E2248 = {
  code: "HAMUR_E2248",
  message: "{name} needs {{ {given} }} or {{ verify }}; {rule}",
} as const

export const HAMUR_E2249 = {
  code: "HAMUR_E2249",
  message: '{name} username must not contain ":"',
} as const

export const HAMUR_E2250 = {
  code: "HAMUR_E2250",
  message: "{name} token must not be empty",
} as const

export const HAMUR_E2251 = {
  code: "HAMUR_E2251",
  message: "jwksUri must be an https URL",
} as const

export const HAMUR_E2252 = {
  code: "HAMUR_E2252",
  message: "cacheTtl must be a positive number of seconds",
} as const

export const HAMUR_E2253 = {
  code: "HAMUR_E2253",
  message: "{caller} does not support the algorithm {algorithm}",
} as const

export const HAMUR_E2254 = {
  code: "HAMUR_E2254",
  message: "JWT key: an {kind} JWK needs {member} in base64url",
} as const

export const HAMUR_E2255 = {
  code: "HAMUR_E2255",
  message: 'JWT key: a {caller} key needs the "{use}" usage',
} as const

export const HAMUR_E2256 = {
  code: "HAMUR_E2256",
  message: "JWT key: a string key is an HMAC secret; give a public or private key as a JsonWebKey or CryptoKey",
} as const

export const HAMUR_E2257 = {
  code: "HAMUR_E2257",
  message: "JWT key must be a CryptoKey, a JsonWebKey, or an HMAC secret string or bytes",
} as const

export const HAMUR_E2258 = {
  code: "HAMUR_E2258",
  message: "signJWT needs a private key: the JWK has no d",
} as const

export const HAMUR_E2259 = {
  code: "HAMUR_E2259",
  message: "JWT key: the {kty} JWK could not be imported for {alg}: {reason}",
} as const

export const HAMUR_E2260 = {
  code: "HAMUR_E2260",
  message: "{caller} {name} must be a finite number of seconds",
} as const

export const HAMUR_E2261 = {
  code: "HAMUR_E2261",
  message: "signJWT needs a payload object",
} as const

export const HAMUR_E2262 = {
  code: "HAMUR_E2262",
  message: "signJWT got {claim} in the payload and {option}",
} as const

export const HAMUR_E2263 = {
  code: "HAMUR_E2263",
  message: "signJWT: the key does not fit {alg}",
} as const

export const HAMUR_E2264 = {
  code: "HAMUR_E2264",
  message: "verifyJWT needs options.algorithms, a list of the algorithms to accept",
} as const

export const HAMUR_E2265 = {
  code: "HAMUR_E2265",
  message: "verifyJWT {option} must be a non-negative number of seconds",
} as const

export const HAMUR_E2266 = {
  code: "HAMUR_E2266",
  message: "seal purpose must be 1 to 128 visible ASCII characters",
} as const

export const HAMUR_E2267 = {
  code: "HAMUR_E2267",
  message: 'seal purpose "{purpose}" is reserved for Hamur',
} as const

export const HAMUR_E2268 = {
  code: "HAMUR_E2268",
  message: '{name} needs a purpose, a string starting with "hamur-"',
} as const

export const HAMUR_E2269 = {
  code: "HAMUR_E2269",
  message: '{name} purpose "{purpose}" is not reserved for Hamur; app values use seal',
} as const

export const HAMUR_E2270 = {
  code: "HAMUR_E2270",
  message: "{name} ttl must be a positive integer of seconds",
} as const

export const HAMUR_E2271 = {
  code: "HAMUR_E2271",
  message: "{name} needs a password of at least {min} characters",
} as const

export const HAMUR_E2272 = {
  code: "HAMUR_E2272",
  message: "A session password must be at least {min} characters",
} as const

export const HAMUR_E2273 = {
  code: "HAMUR_E2273",
  message: "{name} takes at most {max} passwords",
} as const

export const HAMUR_E2274 = {
  code: "HAMUR_E2274",
  message: "seal value is too large: sealed it would be over 1 MiB, which unseal refuses",
} as const

export const HAMUR_E2275 = {
  code: "HAMUR_E2275",
  message: "signed cookie takes at most {max} secrets",
} as const

export const HAMUR_E2276 = {
  code: "HAMUR_E2276",
  message: "signed cookie needs a secret of at least {min} characters",
} as const

export const HAMUR_E2277 = {
  code: "HAMUR_E2277",
  message: "session.{method} key must be a string",
} as const

export const HAMUR_E2278 = {
  code: "HAMUR_E2278",
  message: "session.flash needs a value; undefined cannot be stored",
} as const

export const HAMUR_E2279 = {
  code: "HAMUR_E2279",
  message: "useSession maxAge must be at least 1 second",
} as const

export const HAMUR_E2280 = {
  code: "HAMUR_E2280",
  message: "useSession idleTimeout must be at least 1 second",
} as const

export const HAMUR_E2281 = {
  code: "HAMUR_E2281",
  message: "useSession header must be a header name",
} as const

export const HAMUR_E2282 = {
  code: "HAMUR_E2282",
  message: 'useSession header "{header}" is reserved; use a name of your own such as "x-hamur-session"',
} as const

export const HAMUR_E2283 = {
  code: "HAMUR_E2283",
  message: "useSession with storage needs maxAge or idleTimeout; a stored session without one is never removed",
} as const

export const HAMUR_E2284 = {
  code: "HAMUR_E2284",
  message: "useSession storage {storage} is not mounted{hint}",
} as const

export const HAMUR_E2285 = {
  code: "HAMUR_E2285",
  message: 'useSession was already called for the cookie "{cookie}" in this request with other options',
} as const

export const HAMUR_E2286 = {
  code: "HAMUR_E2286",
  message: "session.update takes an object",
} as const

export const HAMUR_E2287 = {
  code: "HAMUR_E2287",
  message: "session.regenerate data must be an object",
} as const

export const HAMUR_E2288 = {
  code: "HAMUR_E2288",
  message: 'setChunkedCookie cannot sign cookie "{name}": signed cookies cannot be chunked',
} as const

export const HAMUR_E2289 = {
  code: "HAMUR_E2289",
  message:
    "an access token needs the request context: server.asyncContext: true in hamur.config.ts, and on cloudflare the nodejs_compat compatibility flag",
} as const

export const HAMUR_E2290 = {
  code: "HAMUR_E2290",
  message: "hashPassword and verifyPassword need a server; the static preset has none",
} as const

export const HAMUR_E2291 = {
  code: "HAMUR_E2291",
  message: "argon2id hashes verify only on the bun preset",
} as const

export const HAMUR_E2292 = {
  code: "HAMUR_E2292",
  message: 'signURL takes an app path that starts with "/" (got "{path}")',
} as const

export const HAMUR_E2293 = {
  code: "HAMUR_E2293",
  message: "taint needs a string of at least 8 characters",
} as const

export const HAMUR_E2296 = {
  code: "HAMUR_E2296",
  message: "authorization needs policies and server/policies/entities.ts with defineEntities({{ principal, sources }})",
} as const

export const HAMUR_E2297 = {
  code: "HAMUR_E2297",
  message: "principal of defineEntities must return {{ type, id }}, both strings, or null",
} as const

export const HAMUR_E2299 = {
  code: "HAMUR_E2299",
  message: "{action} is not an action of the authorization schema",
} as const

export const HAMUR_E2301 = {
  code: "HAMUR_E2301",
  message:
    "server/policies/entities.ts has no source for {type}, an entity type of the schema with attributes or parents",
} as const

export const HAMUR_E2302 = {
  code: "HAMUR_E2302",
  message: "authorization loaded more than {max} entities in one request",
} as const

export const HAMUR_E2305 = {
  code: "HAMUR_E2305",
  message: "entity {entity} has a parent chain deeper than {max}",
} as const

export const HAMUR_E2308 = {
  code: "HAMUR_E2308",
  message: "{what} {name} is not an identifier",
} as const

export const HAMUR_E2309 = {
  code: "HAMUR_E2309",
  message: "the tableEntities source for {resource} does not read attribute {name} as the schema declares it, {type}",
} as const

export const HAMUR_E2310 = {
  code: "HAMUR_E2310",
  message: "{call} needs a tableEntities source for {type}; a function source cannot become SQL",
} as const

export const HAMUR_E2311 = {
  code: "HAMUR_E2311",
  message: 'handleCors: credentials cannot be used with origin "*"; list the allowed origins',
} as const

export const HAMUR_E2313 = {
  code: "HAMUR_E2313",
  message: "handleCors: invalid {what} {value}",
} as const

export const HAMUR_E2314 = {
  code: "HAMUR_E2314",
  message: "handleCors: maxAge must be a non-negative integer of seconds",
} as const

export const HAMUR_E2315 = {
  code: "HAMUR_E2315",
  message: "handleCors: preflight.status must be 200 or 204",
} as const

export const HAMUR_E2316 = {
  code: "HAMUR_E2316",
  message: "csrf needs a secret of at least 32 characters",
} as const

export const HAMUR_E2317 = {
  code: "HAMUR_E2317",
  message: "csrf session must be the awaited result of useSession(event, …)",
} as const

export const HAMUR_E2318 = {
  code: "HAMUR_E2318",
  message: "{place}: {range} is not an IP range",
} as const

export const HAMUR_E2319 = {
  code: "HAMUR_E2319",
  message: "ipRestriction needs {{ allow }} or {{ deny }}",
} as const

export const HAMUR_E2320 = {
  code: "HAMUR_E2320",
  message: "ipRestriction {key} must be an array of IP ranges",
} as const

export const HAMUR_E2321 = {
  code: "HAMUR_E2321",
  message: "ipRestriction allow is empty; omit it to allow every address",
} as const

export const HAMUR_E2322 = {
  code: "HAMUR_E2322",
  message: "rateLimit needs {{ limit, window }}",
} as const

export const HAMUR_E2323 = {
  code: "HAMUR_E2323",
  message: "rateLimit {field} {problem}",
} as const

export const HAMUR_E2324 = {
  code: "HAMUR_E2324",
  message: 'rateLimit key must be "ip", "fingerprint" or a function',
} as const

export const HAMUR_E2325 = {
  code: "HAMUR_E2325",
  message: "rateLimit storage must be the name of a storage mount",
} as const

export const HAMUR_E2326 = {
  code: "HAMUR_E2326",
  message: "rateLimit key must return a string (got {got})",
} as const

export const HAMUR_E2327 = {
  code: "HAMUR_E2327",
  message: "verifyTurnstile needs runtimeConfig.{key}",
} as const

export const HAMUR_E2328 = {
  code: "HAMUR_E2328",
  message: "verifyTurnstile reads runtimeConfig.{key}, which is a {type}, not a string",
} as const

export const HAMUR_E2329 = {
  code: "HAMUR_E2329",
  message: "verifyTurnstile secret must not be empty",
} as const

export const HAMUR_E2330 = {
  code: "HAMUR_E2330",
  message: "{label} must be a handler made with defineHandler",
} as const

export const HAMUR_E2331 = {
  code: "HAMUR_E2331",
  message: "{label} cannot have route, raw, websocket, batch, live, jsonRpc or mcp",
} as const

export const HAMUR_E2332 = {
  code: "HAMUR_E2332",
  message: "{option} must be {kind}",
} as const

export const HAMUR_E2334 = {
  code: "HAMUR_E2334",
  message: "{label} needs uri or uriTemplate, not both",
} as const

export const HAMUR_E2335 = {
  code: "HAMUR_E2335",
  message: "{label}: {key} must be a string",
} as const

export const HAMUR_E2337 = {
  code: "HAMUR_E2337",
  message: "{label}: {key} {written} is already resource {owner}",
} as const

export const HAMUR_E2338 = {
  code: "HAMUR_E2338",
  message: "{label}: its input schema has no ~standard.jsonSchema; use a library that implements Standard JSON Schema",
} as const

export const HAMUR_E2339 = {
  code: "HAMUR_E2339",
  message: "{label}: input must be an object schema (MCP {kind} arguments are an object)",
} as const

export const HAMUR_E2340 = {
  code: "HAMUR_E2340",
  message: "{label}: argument {argument} must be a string schema (MCP prompt arguments are strings)",
} as const

export const HAMUR_E2341 = {
  code: "HAMUR_E2341",
  message: "{label} needs meta.description",
} as const

export const HAMUR_E2342 = {
  code: "HAMUR_E2342",
  message: "{label}: its {direction} schema's ~standard.jsonSchema.{direction} returned no object",
} as const

export const HAMUR_E2343 = {
  code: "HAMUR_E2343",
  message: "{label}: annotations must be an object; it takes {keys}",
} as const

export const HAMUR_E2344 = {
  code: "HAMUR_E2344",
  message: "{label}: annotations has no key {key}; it takes {keys}",
} as const

export const HAMUR_E2345 = {
  code: "HAMUR_E2345",
  message: "{label}: x-mcp-header {value} at {pointer} is invalid: {reason}",
} as const

export const HAMUR_E2346 = {
  code: "HAMUR_E2346",
  message: "mcp resource {name} returned a stream; a resource read answers one result",
} as const

export const HAMUR_E2347 = {
  code: "HAMUR_E2347",
  message: "feed: {label} {value} is not a date",
} as const

export const HAMUR_E2348 = {
  code: "HAMUR_E2348",
  message: 'feed: {what} "{value}" is relative and site.url is not set',
} as const

export const HAMUR_E2349 = {
  code: "HAMUR_E2349",
  message: 'feed: {what} "{value}" is not a URL',
} as const

export const HAMUR_E2350 = {
  code: "HAMUR_E2350",
  message: 'feed: atom item "{title}" needs published or updated',
} as const

export const HAMUR_E2351 = {
  code: "HAMUR_E2351",
  message: "feed: atom feed needs {what}",
} as const

export const HAMUR_E2352 = {
  code: "HAMUR_E2352",
  message: 'feed: format "{format}" must be "rss", "atom" or "json"',
} as const

export const HAMUR_E2353 = {
  code: "HAMUR_E2353",
  message: "The event stream {name} must be a string without CR, LF or NUL",
} as const

export const HAMUR_E2354 = {
  code: "HAMUR_E2354",
  message: "The event stream retry must be a non-negative integer of milliseconds; got {value}",
} as const

export const HAMUR_E2355 = {
  code: "HAMUR_E2355",
  message: "heartbeat must be false, 0 or an integer from 1 to {max} milliseconds; got {value}",
} as const

export const HAMUR_E2356 = {
  code: "HAMUR_E2356",
  message: "createEventStream source must yield objects with data",
} as const

export const HAMUR_E2357 = {
  code: "HAMUR_E2357",
  message: "createStream type must be a content type string",
} as const

export const HAMUR_E2358 = {
  code: "HAMUR_E2358",
  message: "createStream write takes a string or a Uint8Array",
} as const

export const HAMUR_E2359 = {
  code: "HAMUR_E2359",
  message: 'server.openapi.{key} must start with "/", hold no "?" or "#"; got {path}',
} as const

export const HAMUR_E2360 = {
  code: "HAMUR_E2360",
  message: 'server.openapi.ui must be false, "scalar", "swagger" or {{ provider, path }} (got {ui})',
} as const

export const HAMUR_E2361 = {
  code: "HAMUR_E2361",
  message: "server.openapi.ui.path must differ from server.openapi.path",
} as const

export const HAMUR_E2362 = {
  code: "HAMUR_E2362",
  message: "server.openapi must be true, false or an object",
} as const

export const HAMUR_E2363 = {
  code: "HAMUR_E2363",
  message: "server.openapi.{key} cannot be set; Hamur writes it",
} as const

export const HAMUR_E2364 = {
  code: "HAMUR_E2364",
  message: "server.openapi.prerender must be a boolean (got {value})",
} as const

export const HAMUR_E2365 = {
  code: "HAMUR_E2365",
  message: "WebSocket topic must be a non-empty string of at most {max} characters",
} as const

export const HAMUR_E2366 = {
  code: "HAMUR_E2366",
  message: 'topics starting "{prefix}" are Hamur\'s own',
} as const

export const HAMUR_E2367 = {
  code: "HAMUR_E2367",
  message: 'WebSocket option origin must be "same", "any", a list of origins or a function (got {value})',
} as const

export const HAMUR_E2368 = {
  code: "HAMUR_E2368",
  message:
    'WebSocket origin entry {value} must be an origin such as "https://app.example" (scheme, host and port only)',
} as const

export const HAMUR_E2369 = {
  code: "HAMUR_E2369",
  message: "websocket must be an object of hooks",
} as const

export const HAMUR_E2370 = {
  code: "HAMUR_E2370",
  message: '{subject} "{key}" is not a key; use {keys}',
} as const

export const HAMUR_E2371 = {
  code: "HAMUR_E2371",
  message: "websocket ping ({ping}) must be below idleTimeout ({idleTimeout}), or 0",
} as const

export const HAMUR_E2372 = {
  code: "HAMUR_E2372",
  message: "websocket maxBackpressure must be a positive integer of bytes (got {value})",
} as const

export const HAMUR_E2373 = {
  code: "HAMUR_E2373",
  message: "websocket compress must be true or false (got {value})",
} as const

export const HAMUR_E2374 = {
  code: "HAMUR_E2374",
  message: "websocket durableName must be a function (got {value})",
} as const

export const HAMUR_E2375 = {
  code: "HAMUR_E2375",
  message: "websocket schema must be an object; use {keys}",
} as const

export const HAMUR_E2376 = {
  code: "HAMUR_E2376",
  message: "peer.send takes a string, ArrayBuffer or Uint8Array; set websocket.schema to send JSON values",
} as const

export const HAMUR_E2377 = {
  code: "HAMUR_E2377",
  message: "websocket {name} must be an integer from 0 to {max} seconds (got {value})",
} as const

export const HAMUR_E2378 = {
  code: "HAMUR_E2378",
  message: 'WebSocket hook "{name}" must be a function',
} as const

export const HAMUR_E2379 = {
  code: "HAMUR_E2379",
  message: 'Enum "{name}" cannot represent value: {value}',
} as const

export const HAMUR_E2380 = {
  code: "HAMUR_E2380",
  message: 'Runtime Object type "{name}" is not a possible type for "{abstract}" (field {coordinate}).',
} as const

export const HAMUR_E2381 = {
  code: "HAMUR_E2381",
  message:
    'Abstract type "{name}" must resolve to an Object type at runtime for field {coordinate}; provide a __resolveType resolver or a string __typename on the value.',
} as const

export const HAMUR_E2382 = {
  code: "HAMUR_E2382",
  message: "Invalid GraphQL resolvers:\n{problems}",
} as const

export const HAMUR_E2383 = {
  code: "HAMUR_E2383",
  message: "The subscription field {coordinate} has no subscribe resolver.",
} as const

export const HAMUR_E2384 = {
  code: "HAMUR_E2384",
  message: "Expected Iterable, but did not find one for field {coordinate}.",
} as const

export const HAMUR_E2385 = {
  code: "HAMUR_E2385",
  message: "unknown cache profile {name} (known: {known})",
} as const

export const HAMUR_E2386 = {
  code: "HAMUR_E2386",
  message: "Cache option {name} must be a {kind} number of seconds",
} as const

export const HAMUR_E2387 = {
  code: "HAMUR_E2387",
  message: "{owner} maxEntrySize must be a positive integer of bytes (got {got})",
} as const

export const HAMUR_E2388 = {
  code: "HAMUR_E2388",
  message: "maxResolveTime must be a number of seconds, 0 or Infinity (got {got})",
} as const

export const HAMUR_E2389 = {
  code: "HAMUR_E2389",
  message: "cacheLife profile must be a profile name or {{ maxAge }} (got {got})",
} as const

export const HAMUR_E2390 = {
  code: "HAMUR_E2390",
  message: 'revalidateTag mode must be "expire" or "stale" (got {got})',
} as const

export const HAMUR_E2391 = {
  code: "HAMUR_E2391",
  message: "revalidatePath {problem}",
} as const

export const HAMUR_E2392 = {
  code: "HAMUR_E2392",
  message: 'revalidatePath({path}, "page"): no page has that pattern',
} as const

export const HAMUR_E2393 = {
  code: "HAMUR_E2393",
  message: "revalidatePath({args}) {problem}",
} as const

export const HAMUR_E2394 = {
  code: "HAMUR_E2394",
  message: "{call} {verb} a function",
} as const

export const HAMUR_E2395 = {
  code: "HAMUR_E2395",
  message: "{owner} integrity must be a non-empty string (got {got})",
} as const

export const HAMUR_E2396 = {
  code: "HAMUR_E2396",
  message:
    "{owner} integrity needs a named function: with integrity the name, not the source, tells caches apart, so it must be unique per integrity (got an anonymous function)",
} as const

export const HAMUR_E2397 = {
  code: "HAMUR_E2397",
  message: "{owner} needs maxAge, a profile or server.cache.defaults.maxAge",
} as const

export const HAMUR_E2398 = {
  code: "HAMUR_E2398",
  message: "Cache option tags must {rule}",
} as const

export const HAMUR_E2399 = {
  code: "HAMUR_E2399",
  message: "{owner} {hook} must return a boolean (got {got})",
} as const

export const HAMUR_E2400 = {
  code: "HAMUR_E2400",
  message: "{owner} {hook} must be a function (got {got})",
} as const

export const HAMUR_E2401 = {
  code: "HAMUR_E2401",
  message: "defineCachedHandler {option} must be a boolean (got {got})",
} as const

export const HAMUR_E2402 = {
  code: "HAMUR_E2402",
  message: "{owner} base must be a mount name or a non-empty array of distinct mount names (got {got})",
} as const

export const HAMUR_E2403 = {
  code: "HAMUR_E2403",
  message: "{who} {option} must be {rule} (got {got})",
} as const

export const HAMUR_E2404 = {
  code: "HAMUR_E2404",
  message: 'allowCookies and varies: ["cookie"] cannot be set together; allowCookies already keys on the named cookies',
} as const

export const HAMUR_E2405 = {
  code: "HAMUR_E2405",
  message: "{owner} {field} must be an array of strings (got {got})",
} as const

export const HAMUR_E2406 = {
  code: "HAMUR_E2406",
  message: "{owner} must be false or an object of cache options (got {got})",
} as const

export const HAMUR_E2407 = {
  code: "HAMUR_E2407",
  message: "cache tag {tag} must be 1 to 256 printable ASCII characters without spaces or commas",
} as const

export const HAMUR_E2408 = {
  code: "HAMUR_E2408",
  message: "{call} has no {key}; it takes {keys}",
} as const

export const HAMUR_E2409 = {
  code: "HAMUR_E2409",
  message: "{subject} must be a Standard Schema{or}",
} as const

export const HAMUR_E2410 = {
  code: "HAMUR_E2410",
  message: "enqueue payload is {kb} KB; Cloudflare Queues take 128 KB",
} as const

export const HAMUR_E2411 = {
  code: "HAMUR_E2411",
  message: "enqueue needs the queue binding {binding} (tasks.queue.binding), which is not in the worker's env",
} as const

export const HAMUR_E2412 = {
  code: "HAMUR_E2412",
  message: "enqueue delay must be a whole number of seconds from 0 to {max} (got {got})",
} as const

export const HAMUR_E2413 = {
  code: "HAMUR_E2413",
  message: "enqueue delay {problem}",
} as const

export const HAMUR_E2414 = {
  code: "HAMUR_E2414",
  message: "enqueue({name}) was refused: the server is shutting down (enqueue is not durable on the {runtime} preset)",
} as const

export const HAMUR_E2415 = {
  code: "HAMUR_E2415",
  message: "{key} must be {rule}",
} as const

export const HAMUR_E2416 = {
  code: "HAMUR_E2416",
  message: "{label}: not an app event; declare it in server/events.ts or in a module's addAppEvents file",
} as const

export const HAMUR_E2417 = {
  code: "HAMUR_E2417",
  message: "{label}: the payload is refused by its schema: {reason}{where}",
} as const

export const HAMUR_E2418 = {
  code: "HAMUR_E2418",
  message: 'metric "{name}": buckets must be finite numbers in increasing order',
} as const

export const HAMUR_E2419 = {
  code: "HAMUR_E2419",
  message: "metric name must match {pattern} (got {got})",
} as const

export const HAMUR_E2420 = {
  code: "HAMUR_E2420",
  message: 'metric "{name}" is a {existing}, not a {type}',
} as const

export const HAMUR_E2421 = {
  code: "HAMUR_E2421",
  message: "OTLP export dropped {count} {noun}: {reason}",
} as const

export const HAMUR_E2422 = {
  code: "HAMUR_E2422",
  message: "setServerTiming: name must match {pattern} (got {got})",
} as const

export const HAMUR_E2423 = {
  code: "HAMUR_E2423",
  message: "setServerTiming: duration must be a finite number of ms (got {got})",
} as const

export const HAMUR_E2424 = {
  code: "HAMUR_E2424",
  message: "readAsset(url): {problem}",
} as const

export const HAMUR_E2425 = {
  code: "HAMUR_E2425",
  message: "readAsset needs {name}, which {platform} sets for every deployment",
} as const

export const HAMUR_E2426 = {
  code: "HAMUR_E2426",
  message: "assertBodySize limit must be a positive integer of bytes (got {got})",
} as const

export const HAMUR_E2427 = {
  code: "HAMUR_E2427",
  message: "{call} was called outside a request",
} as const

export const HAMUR_E2428 = {
  code: "HAMUR_E2428",
  message: "{call} needs the request context; set server.asyncContext: true in hamur.config.ts",
} as const

export const HAMUR_E2429 = {
  code: "HAMUR_E2429",
  message:
    "{call} needs AsyncLocalStorage, which this runtime does not provide; on cloudflare add the nodejs_compat compatibility flag",
} as const

export const HAMUR_E2430 = {
  code: "HAMUR_E2430",
  message: "createFetch binding needs the cloudflare preset",
} as const

export const HAMUR_E2431 = {
  code: "HAMUR_E2431",
  message: 'createFetch binding "{name}" is not in the env; declare it in services of the wrangler config',
} as const

export const HAMUR_E2432 = {
  code: "HAMUR_E2432",
  message: "{call} needs a running app handler{hint}",
} as const

export const HAMUR_E2433 = {
  code: "HAMUR_E2433",
  message: "a handler needs a function or an object with a `handler` function",
} as const

export const HAMUR_E2434 = {
  code: "HAMUR_E2434",
  message: "The default export of {file} is not a handler; give it a function of the event",
} as const

export const HAMUR_E2435 = {
  code: "HAMUR_E2435",
  message: "withLock key must be a non-empty string",
} as const

export const HAMUR_E2436 = {
  code: "HAMUR_E2436",
  message: "withLock ttl must be a positive integer of seconds",
} as const

export const HAMUR_E2437 = {
  code: "HAMUR_E2437",
  message: "withLock needs an atomic increment; {storage} {state}; mount it on redis, db or sqlite",
} as const

export const HAMUR_E2438 = {
  code: "HAMUR_E2438",
  message: "onFile must return a File, a string or nothing",
} as const

export const HAMUR_E2439 = {
  code: "HAMUR_E2439",
  message: "fromNodeHandler needs a function (req, res, next) (got {got})",
} as const

export const HAMUR_E2440 = {
  code: "HAMUR_E2440",
  message: "fromNodeHandler runs on the bun and node presets only: this server entry has no node:http",
} as const

export const HAMUR_E2441 = {
  code: "HAMUR_E2441",
  message: "server.pubsub needs url or REDIS_URL",
} as const

export const HAMUR_E2442 = {
  code: "HAMUR_E2442",
  message: "{source} must be a redis:// or rediss:// URL",
} as const

export const HAMUR_E2443 = {
  code: "HAMUR_E2443",
  message: "server.revalidate needs {env} or server.revalidate.token",
} as const

export const HAMUR_E2444 = {
  code: "HAMUR_E2444",
  message: "server.revalidate token must be at least {min} characters (got {got})",
} as const

export const HAMUR_E2445 = {
  code: "HAMUR_E2445",
  message: "rewriteHTML needs HTMLRewriter, which this runtime does not have (bun or cloudflare preset)",
} as const

export const HAMUR_E2446 = {
  code: "HAMUR_E2446",
  message: "{fn}: route {path} has parameter {param}, which input does not declare",
} as const

export const HAMUR_E2447 = {
  code: "HAMUR_E2447",
  message: "a SqlFragment is made by Hamur only",
} as const

export const HAMUR_E2448 = {
  code: "HAMUR_E2448",
  message: "Invalid redirect status {status}",
} as const

export const HAMUR_E2449 = {
  code: "HAMUR_E2449",
  message: "trustedHops must be an integer from 1 to 10",
} as const

export const HAMUR_E2450 = {
  code: "HAMUR_E2450",
  message: 'handleCacheHeaders etag must be quoted, such as "v1" or W/"v1" (got {got})',
} as const

export const HAMUR_E2451 = {
  code: "HAMUR_E2451",
  message: "handleCacheHeaders modifiedTime must be a Date, a timestamp or a date string (got {got})",
} as const

export const HAMUR_E2452 = {
  code: "HAMUR_E2452",
  message:
    'fromWebHandler without base needs a catch-all route such as "/api/hono/**:path"; {pathname} matched a route without one, so pass {{ base }}',
} as const

export const HAMUR_E2453 = {
  code: "HAMUR_E2453",
  message: "fromWebHandler needs a fetch function (request, env, ctx) => Response or an app with one (got {got})",
} as const

export const HAMUR_E2454 = {
  code: "HAMUR_E2454",
  message: 'fromWebHandler base must be a path that starts with "/" (got {got})',
} as const

export const HAMUR_E2455 = {
  code: "HAMUR_E2455",
  message: "{call} was called in task {task}, which runs outside a request",
} as const

export const HAMUR_E2456 = {
  code: "HAMUR_E2456",
  message: "{call} needs an event outside a request",
} as const

export const HAMUR_E2457 = {
  code: "HAMUR_E2457",
  message:
    "useRuntimeConfig() needs the event before the first request on the {preset} preset; pass the event, or read it in a server plugin",
} as const

export const HAMUR_E2458 = {
  code: "HAMUR_E2458",
  message: "cache tag {tag} uses the reserved prefix {prefix}; {reaches} reaches it",
} as const

export const HAMUR_E2483 = {
  code: "HAMUR_E2483",
  message: "useDraftMode maxAge must be a positive whole number of seconds (got {got})",
} as const

export const HAMUR_E2484 = {
  code: "HAMUR_E2484",
  message: "useDraftMode needs HAMUR_KEY; run hamur create-key",
} as const

export const HAMUR_E2485 = {
  code: "HAMUR_E2485",
  message: "useDraftMode needs the event of a request the app handler serves",
} as const

export const HAMUR_E2486 = {
  code: "HAMUR_E2486",
  message:
    "bypassCache() ran on {path} after its cache was looked up; call it in the tenant source's gate, a request hook or a request step",
} as const

export const HAMUR_W2005 = {
  code: "HAMUR_W2005",
  message: "{place}: origin {pattern} with credentials also matches http: origins; start it with ^https:",
} as const

export const HAMUR_W2008 = {
  code: "HAMUR_W2008",
  message: "HAMUR_KEY is not set; using a key for this process: sealed values do not survive a restart",
} as const

export const HAMUR_W2026 = {
  code: "HAMUR_W2026",
  message: 'rateLimit: a request has no client address; counting it under "unknown" (set server.requestIP)',
} as const

export const HAMUR_W2027 = {
  code: "HAMUR_W2027",
  message: "ipRestriction: {problem}; refusing it{hint}",
} as const

export const HAMUR_W2029 = {
  code: "HAMUR_W2029",
  message: "{label} {part} schema {problem}; documented as {{}}",
} as const

export const HAMUR_W2030 = {
  code: "HAMUR_W2030",
  message: 'operationId "{id}" is used more than once; {method} {path} gets "{id}_{count}"',
} as const

export const HAMUR_W2031 = {
  code: "HAMUR_W2031",
  message: "{path} answers every method; documented as get, give it a method",
} as const

export const HAMUR_W2032 = {
  code: "HAMUR_W2032",
  message: "increment on {names} is not atomic across instances",
} as const

export const HAMUR_W2033 = {
  code: "HAMUR_W2033",
  message: "storage {quoted} is in memory on {preset}; configure storage.{name}",
} as const

export const HAMUR_W2034 = {
  code: "HAMUR_W2034",
  message: "event.context.nonce is not a base64 string of at least 22 characters; no nonce is written",
} as const

export const HAMUR_W2035 = {
  code: "HAMUR_W2035",
  message: "CSRF protection on plain http: a sibling subdomain can plant the cookie; use https",
} as const

export const HAMUR_W2036 = {
  code: "HAMUR_W2036",
  message: "server.syncedState has no syncedState:access hook: every client may read and write every room",
} as const

export const HAMUR_W2037 = {
  code: "HAMUR_W2037",
  message: "server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT",
} as const

export const HAMUR_W2038 = {
  code: "HAMUR_W2038",
  message: '{signal}: OTLP protocol "{protocol}" is not supported; Hamur sends http/json',
} as const

export const HAMUR_W2039 = {
  code: "HAMUR_W2039",
  message: '{signal}: OTLP header "{name}" is not valid and was left out',
} as const

export const HAMUR_W2040 = {
  code: "HAMUR_W2040",
  message:
    "metrics: the Prometheus endpoint {path} answers 404 until it has a token; set server.metrics.prometheus.token or HAMUR_METRICS_TOKEN, or token: false to make it public",
} as const

export const HAMUR_W2088 = {
  code: "HAMUR_W2088",
  message:
    "{pattern} read {what} in a cached render, which drops it; list it in {rule} or read it outside the cached render",
} as const
