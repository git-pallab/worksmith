/** Grey shapes shown while a page or a part of it is loading. They follow the layout that comes next, so little moves. */
export const Bone = ({ className = '' }: { className?: string }) => <span className={`block bg-[#e6e4df] ${className.includes('rounded') ? '' : 'rounded-md'} ${className}`} />
const many = (n: number) => Array.from({ length: n }, (_, i) => i)
const box = 'rounded-xl border border-line bg-white'

/** Screen readers hear one word; the shapes are only for the eye. `quiet` is for places that are announced already. They stand still for people who ask for less motion. */
export const Loading = ({ children, text = 'Loading…', quiet, className = '' }: { children: React.ReactNode; text?: string; quiet?: boolean; className?: string }) => (
  <div role={quiet ? undefined : 'status'} className={className}><span className="sr-only">{text}</span><div aria-hidden="true" className="motion-safe:animate-pulse">{children}</div></div>
)

export const TitleBones = ({ buttons = 0 }: { buttons?: number }) => (
  <div className="mb-5"><Bone className="my-1.5 h-4 w-28" />
    <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div><Bone className="h-7 w-44 sm:h-8 sm:w-56" /><Bone className="mt-2.5 h-4 w-64 max-w-full" /></div>{buttons > 0 && <div className="flex gap-2.5">{many(buttons).map(i => <Bone key={i} className="h-11 w-28 rounded-lg" />)}</div>}</div>
  </div>
)
const AccountTitleBones = () => (
  <div className="mb-4 sm:mb-6"><Bone className="my-1.5 h-4 w-28 max-sm:hidden" /><div className="-mx-4 flex min-h-16 items-center border-b border-line bg-white px-4 sm:mx-0 sm:mt-2 sm:min-h-0 sm:border-0 sm:bg-transparent sm:p-0"><Bone className="h-6 w-40 sm:h-8 sm:w-56" /></div></div>
)
const widths = ['w-2/5', 'w-1/2', 'w-1/3', 'w-3/5']
const RowBones = ({ rows = 6 }: { rows?: number }) => <div className="divide-y divide-line">{many(rows).map(i => <div key={i} className="flex items-center gap-3 px-5 py-3.5"><Bone className="size-9 shrink-0 rounded-full" /><div className="min-w-0 flex-1 space-y-2"><Bone className={`h-4 ${widths[i % 4]}`} /><Bone className="h-3.5 w-1/4" /></div><Bone className="hidden h-4 w-24 sm:block" /><Bone className="h-6 w-20" /></div>)}</div>
const CardBones = ({ lines = 3, className = '' }: { lines?: number; className?: string }) => <div className={`${box} p-5 ${className}`}><Bone className="mb-5 h-5 w-36" /><div className="space-y-3.5">{many(lines).map(i => <div key={i} className="flex justify-between gap-6"><Bone className={`h-4 ${widths[i % 4]}`} /><Bone className="h-4 w-1/5" /></div>)}</div></div>
const TabBones = () => <div className="mb-5 flex gap-6 border-b border-line pb-3.5">{many(4).map(i => <Bone key={i} className="h-5 w-16" />)}</div>

const ListBones = () => <><TitleBones buttons={1} /><TabBones /><div className={`${box} overflow-hidden`}><RowBones rows={8} /></div></>
const DetailBones = () => <><TitleBones /><div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]"><div className="space-y-5"><CardBones lines={5} /><CardBones lines={3} /></div><div className="space-y-5"><CardBones lines={2} /><CardBones lines={4} /></div></div></>
const TodayBones = () => (
  <><TitleBones buttons={2} />
    <div className={`${box} mb-5 grid grid-cols-2 lg:grid-cols-4`}>{many(4).map(i => <div key={i} className="space-y-2.5 px-5 py-4"><Bone className="h-4 w-24" /><Bone className="h-7 w-14" /><Bone className="h-3.5 w-28 max-w-full" /></div>)}</div>
    <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]"><div className={`${box} overflow-hidden`}><Bone className="m-5 h-5 w-36" /><RowBones /></div><div className="space-y-5"><CardBones /><CardBones /></div></div></>
)

/** Only the part below the heading: the heading of the calendar is on the screen at once. */
export const CalendarBones = ({ view = 'day' }: { view?: 'day' | 'week' | 'month' }) => view === 'month' ? (
  <div className={`${box} grid grid-cols-7 overflow-hidden`}>{many(35).map(i => <div key={i} className="min-h-20 border-r border-b border-line p-2 sm:min-h-28 sm:p-3"><Bone className="h-4 w-5" />{i % 3 === 0 && <Bone className="mt-6 h-2 w-full sm:mt-12" />}</div>)}</div>
) : (
  <div className={`${box} overflow-hidden`}><div className="flex gap-4 border-b border-line px-4 py-3.5">{many(5).map(i => <Bone key={i} className={`h-4 flex-1 ${i > 2 ? 'max-sm:hidden' : ''}`} />)}</div>
    {many(7).map(i => <div key={i} className="flex h-16 items-center gap-4 border-b border-line px-4 last:border-0"><Bone className="h-4 w-24 shrink-0 sm:w-32" /><div className="relative h-11 min-w-0 flex-1"><Bone className={`absolute h-full rounded-lg ${['left-[8%] w-1/4', 'left-[45%] w-1/5', 'left-[20%] w-1/3', 'left-[62%] w-1/4'][i % 4]}`} /></div></div>)}</div>
)
const FloorBones = () => (
  <><TitleBones /><div className={`${box} mb-5 flex flex-wrap gap-3 p-4`}><Bone className="h-11 w-40 rounded-lg" /><Bone className="h-11 w-32 rounded-lg" /><Bone className="h-11 w-24 rounded-lg" /></div>
    <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]"><div className={`${box} p-5`}><Bone className="mb-4 h-5 w-32" /><div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">{many(24).map(i => <Bone key={i} className="h-14 rounded-lg" />)}</div><Bone className="mt-7 mb-4 h-5 w-32" /><div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">{many(4).map(i => <Bone key={i} className="h-20 rounded-lg" />)}</div></div><CardBones /></div></>
)
export const ReportBones = () => (
  <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
    <div className="space-y-5"><div className={`${box} p-5`}><Bone className="h-5 w-20" /><Bone className="mt-3.5 h-9 w-44" /><div className="mt-6 grid h-40 grid-cols-6 items-end gap-2 sm:gap-3.5">{['h-1/3', 'h-1/2', 'h-2/5', 'h-2/3', 'h-3/5', 'h-4/5'].map(h => <Bone key={h} className={h} />)}</div></div>
      <div className={`${box} p-5`}><Bone className="mb-5 h-5 w-60 max-w-full" /><div className="grid grid-cols-6 gap-1 sm:grid-cols-12">{many(48).map(i => <Bone key={i} className="h-11" />)}</div></div></div>
    <div className="space-y-5"><CardBones lines={4} /><CardBones lines={4} /><CardBones lines={2} /></div>
  </div>
)

/** The shapes for a staff page, chosen by its address. */
export const StaffBones = ({ path }: { path: string }) => {
  const [, , page, item] = path.split('/')
  return !page ? <TodayBones /> : page === 'calendar' ? <><TitleBones buttons={2} /><CalendarBones /></> : page === 'floor' ? <FloorBones /> : page === 'reports' ? <><TitleBones buttons={1} /><ReportBones /></> : item || ['settings', 'find', 'website'].includes(page) ? <DetailBones /> : <ListBones />
}
export const AccountBones = ({ path }: { path: string }) => {
  const [, , page, item] = path.split('/')
  if (!page) return <><AccountTitleBones /><div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[1.25fr_1fr]"><div className="space-y-5"><div className={`${box} overflow-hidden rounded-2xl`}><Bone className="h-36 rounded-none sm:h-52" /><div className="space-y-2.5 p-5"><Bone className="h-5 w-1/2" /><Bone className="h-4 w-2/3" /></div></div><div className="grid grid-cols-3 gap-2.5">{many(3).map(i => <Bone key={i} className="h-24 rounded-xl" />)}</div></div><div className="space-y-5"><CardBones /><CardBones lines={2} /></div></div></>
  if (page === 'pass') return <><AccountTitleBones /><div className={`${box} mx-auto max-w-sm p-6`}><Bone className="mx-auto h-5 w-40" /><Bone className="mx-auto mt-5 aspect-square w-60 max-w-full rounded-xl" /><Bone className="mx-auto mt-5 h-4 w-48" /></div></>
  return <><AccountTitleBones />{item ? <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]"><CardBones lines={5} /><CardBones /></div> : <div className="space-y-4">{many(4).map(i => <CardBones key={i} lines={2} />)}</div>}</>
}
/** Booking, payment and quote pages of the website. */
export const SiteBones = () => (
  <section className="shell pb-16 lg:pb-20"><Loading className="pt-5"><Bone className="my-1.5 h-4 w-36" /><Bone className="mt-4 h-9 w-64 max-w-full sm:h-11 sm:w-80" /><div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]"><div className="space-y-4.5"><CardBones lines={4} /><CardBones lines={3} /></div><div className={`${box} p-5 max-lg:hidden`}><Bone className="aspect-16/9 rounded-lg" /><Bone className="mt-5 h-6 w-32" /><Bone className="mt-3 h-4 w-48 max-w-full" /><Bone className="mt-8 h-12 rounded-lg" /></div></div></Loading></section>
)
/** Rooms with their hours, while the free ones are looked up. */
export const RoomBones = () => <Loading quiet text="Checking…">{many(2).map(i => <div key={i} className="mb-3.5 rounded-xl border-2 border-line p-3.5"><Bone className="h-5 w-40" /><Bone className="mt-2 h-4 w-28" /><div className="mt-3.5 grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1.5">{many(12).map(h => <Bone key={h} className="h-11.5 rounded-lg" />)}</div></div>)}</Loading>
export const LineBones = () => <Loading quiet text="Checking…"><Bone className="my-1 h-4 w-4/5" /><Bone className="mt-2.5 h-4 w-2/5" /></Loading>
