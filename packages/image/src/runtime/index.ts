/// <reference path="../env.d.ts" />
import options from "#hamur/image/options"
import providers from "#hamur/image/providers"
import sources from "#hamur/image/sources"
import { createImage, type ImageApi } from "./image.ts"
import { createImgAttributes } from "./img.ts"
import { createPictureAttributes } from "./picture.ts"

const image: ImageApi = createImage({ options, sources, providers })

export const getImage: ImageApi["getImage"] = image.getImage
export const getSizes: ImageApi["getSizes"] = image.getSizes
export const getMeta: ImageApi["getMeta"] = image.getMeta
export const imgAttributes = createImgAttributes(image)
export const pictureAttributes = createPictureAttributes(imgAttributes, { options, providers })
export type { PictureAttributes, PictureOptions, PictureParts } from "./picture.ts"
export type { ImgAttributes, ImgOptions } from "./img.ts"
export { imagePreloadLink, type ImagePreloadLink } from "./img.ts"
export { picturePreloadLink } from "./picture.ts"
