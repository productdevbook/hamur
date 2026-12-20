import type { Load } from 'hamur/app'
import { benchmarksData } from '../home/load'

export const searchKeys = []

export const load = (() => benchmarksData('en')) satisfies Load
