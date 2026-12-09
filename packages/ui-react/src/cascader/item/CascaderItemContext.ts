'use client'
import * as React from 'react'
import type { CascaderItemRow } from '@hamur/ui-dom/cascader'

/** The item the parts inside a Cascader.Item read: its value and its column. */
export const CascaderItemRowContext = React.createContext<CascaderItemRow | undefined>(undefined)
