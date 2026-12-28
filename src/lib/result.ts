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
  already_paid: 'This booking is already paid.',
  cannot_check_in: 'Check-in is only possible on the day of the booking.',
  cannot_move: 'Choose a free space of the same kind.',
  cannot_answer: 'This quote can no longer be answered.',
  cannot_change_own_role: 'You cannot change your own role.',
  not_allowed: 'You do not have permission to do that.',
}

export function explain(error: { message: string; code?: string }) {
  const known = Object.keys(messages).find(k => error.message.includes(k))
  if (known) return messages[known]
  console.error('Unexpected database error:', error.code, error.message)
  return 'Something went wrong. Please try again.'
}
