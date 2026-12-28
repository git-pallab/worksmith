import 'server-only'

/**
 * DEMO_MODE=true lets a client try the app before Razorpay and email are set up:
 * payments succeed without money, and customer login codes appear on screen.
 * Never turn it on for a site with real customers.
 */
export const isDemo = () => process.env.DEMO_MODE === 'true'
