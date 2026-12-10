'use client'
import * as React from 'react'
import type { CascaderColumn } from '@hamur/ui-core'

/** The id of the Cascader.Columns the parts are placed in, which its columns and items name. */
export const CascaderColumnsContext = React.createContext<string | undefined>(undefined)

export const CascaderColumnContext = React.createContext<CascaderColumn | undefined>(undefined)
