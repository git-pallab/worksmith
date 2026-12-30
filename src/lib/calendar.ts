/** Shared by the calendar, the floor plan and the booking page, in the browser and on the server. */
export type Draft = { space?: string; day: string; end?: string; from?: number; to?: number }
export type CalRoom = { id: string; name: string; type: string; capacity: number; price: number; min: number }
export type CalEvent = { id: string; ref: string; name: string; room: string; from: number; to: number; kind: 'paid' | 'in' | 'due' | 'member' | 'held'; text: string; movable: boolean; ready: boolean }
export type CalBlock = { id: string; room: string; from: number; to: number; reason: string; when: string }
/** What the database says a change would do. Nothing is saved yet. */
export type ChangeCheck = { during: string; places: string; old_price: number; new_price: number; paid: number; hours: number }
export type Customer = { name: string; phone: string; email: string; visits: number }
