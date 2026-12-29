import { Icon } from '../icon'

/** Where the customer is in the booking. */
export const Steps = ({ at }: { at: number }) => (
  <ol aria-label="Booking steps" className="flex flex-wrap gap-x-5.5 gap-y-2 text-[0.95rem]">
    {['Choose a space', 'Your details', 'Pay', 'Confirmed'].map((t, i) => (
      <li key={t} aria-current={i === at ? 'step' : undefined} className={`flex items-center gap-2 ${i === at ? 'font-bold' : 'font-medium text-body'}`}>
        <span className={`grid size-6.5 place-items-center rounded-full text-sm font-bold ${i < at ? 'bg-green-800 text-white' : i === at ? 'bg-brand text-white' : 'bg-[#e4e2dd]'}`}>{i < at ? <Icon name="check" className="size-4" /> : i + 1}</span>{t}{i < at && <span className="sr-only"> (done)</span>}
      </li>
    ))}
  </ol>
)
