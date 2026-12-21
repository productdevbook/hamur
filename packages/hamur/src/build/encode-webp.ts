/** The WebP bytes of an image as the `hamur` provider of `@hamur/image` serves them, so `hamur audit` measures the size it would have. */
export const encodeWebp = (image: Bun.Image, quality?: number): Promise<Uint8Array> =>
  image.webp(quality === undefined ? {} : { quality }).bytes()
