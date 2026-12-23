import { propsOf, type PartProps } from '#examples/play'

export const play = (part: string, own?: PartProps | boolean): PartProps => propsOf('react', part, own)
