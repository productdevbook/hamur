/** `hamur dev` sends its own warmup requests with this header set to `1`. */
export const WARMUP_HEADER = "x-hamur-warmup"

export const isWarmup = (request: Request): boolean => request.headers.get(WARMUP_HEADER) === "1"
