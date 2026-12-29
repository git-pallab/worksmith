import { createHash, timingSafeEqual } from 'node:crypto'

// Keeps an online demo private. Only used when DEMO_PASSCODE is set.
export const gateCookie = 'ws-demo'
const sha = (s: string) => createHash('sha256').update('worksmith-demo:' + s).digest()
/** What the browser keeps after the right passcode: not the passcode itself. */
export const gateToken = (passcode: string) => sha(passcode).toString('hex')
export const samePasscode = (typed: string, passcode: string) => timingSafeEqual(sha(typed.trim().toLowerCase()), sha(passcode))
export const samePass = (cookie: string | undefined, passcode: string) => !!cookie && timingSafeEqual(createHash('sha256').update(cookie).digest(), createHash('sha256').update(gateToken(passcode)).digest())
