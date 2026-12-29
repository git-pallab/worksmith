export type Result = { ok?: string; error?: string } | null

const messages: Record<string, string> = {
  not_available: 'Sorry, this was just booked by someone else. Please choose another time or space.',
  closed_that_day: 'We are closed on that day. Please choose another date.',
  outside_hours: 'That time is outside opening hours.',
  too_short: 'This space has a longer minimum booking time.',
  too_long: 'Please book up to 31 days at a time.',
  too_far_ahead: 'Bookings open 180 days ahead.',
  time_invalid: 'Choose an end time after the start time.',
  date_invalid: 'Please check the dates.',
  date_required: 'Choose a date.',
  in_the_past: 'That time has already passed.',
  quantity_invalid: 'Please check the number of desks.',
  not_bookable: 'This space cannot be booked online.',
  too_many_holds: 'You have 3 unpaid bookings. Please pay for or release one first.',
  hold_expired: 'Your reservation time ran out. Please book again.',
  cannot_cancel: 'This booking can no longer be cancelled.',
  already_requested: 'A cancellation request is already waiting for an answer.',
  refund_too_large: 'The refund cannot be more than what was paid.',
  already_paid: 'This is already paid.',
  cannot_check_in: 'Check-in is only possible on the day of the booking.',
  cannot_move: 'Choose a free space of the same kind.',
  cannot_answer: 'This quote can no longer be answered.',
  already_invoiced: 'The invoice is already issued. Ask our team if its details need correcting.',
  gstin_check: 'This GSTIN is not valid.',
  hours_not_allowed: 'Included hours cannot be used for this space.',
  not_enough_hours: 'There are not enough included hours left this month for this booking.',
  no_membership: 'No membership with included hours was found for this person on that date.',
  already_in_team: 'This email already belongs to a company account.',
  team_full: 'A team can have up to 200 people.',
  quote_not_ready: 'The customer has not accepted this quote, or it is a different kind of quote.',
  quote_used: 'This quote was already turned into a membership or an invoice.',
  space_invalid: 'Choose desks or cabins that are in use.',
  space_taken: 'One of these spaces is already assigned to another customer for part of that time.',
  contract_closed: 'This contract was already accepted or withdrawn.',
  membership_ended: 'This membership has ended. Please create a new one.',
  already_renewed: 'This membership is already renewed for its next term.',
  end_date_invalid: 'Choose a day between today and the current end date.',
  line_invalid: 'Each line needs a description, a quantity and a price.',
  amount_too_large: 'This amount is too large for one invoice.',
  amount_too_high: 'The payment cannot be more than what is still due.',
  amount_mismatch: 'The amount due has changed. Please reload the page and try again.',
  credit_too_large: 'The credit cannot be more than what is left of the invoice.',
  already_credited: 'This invoice already has a credit note, so it cannot be reissued.',
  use_cancellation: 'This invoice is for a booking. Cancel or refund the booking instead.',
  nothing_to_refund: 'There is nothing to refund on this invoice.',
  cannot_change_own_role: 'You cannot change your own role.',
  not_allowed: 'You do not have permission to do that.',
}

export function explain(error: { message: string; code?: string }) {
  const known = Object.keys(messages).find(k => error.message.includes(k))
  if (known) return messages[known]
  console.error('Unexpected database error:', error.code, error.message)
  return 'Something went wrong. Please try again.'
}
