import { Views } from './kit'

export const LeadViews = ({ current }: { current: 'board' | 'list' | 'tours' }) => <Views label="Leads and tours" current={current} items={[['board', 'Board', '/staff/leads/'], ['list', 'List', '/staff/leads/?view=list'], ['tours', 'Tours', '/staff/tours/']]} />
