import { getImage, getMeta, getSizes, imgAttributes, pictureAttributes } from "../runtime/index.ts"
import { createImg } from "./react-img.ts"
import { createPicture } from "./react-picture.ts"

export type { ImgProps, ImgState } from "./react-img.ts"
export type { PictureProps } from "./react-picture.ts"
export { getImage, getMeta, getSizes }
export const Img = createImg(imgAttributes)
export const Picture = createPicture(pictureAttributes)
