'use client'

import { btnQuiet } from './kit'

export const PrintButton = () => <button type="button" onClick={() => window.print()} className={`${btnQuiet} print:hidden`}>Print or save as PDF</button>
