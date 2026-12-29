import Image from 'next/image'
import { Icon } from '@/components/icon'
import { PhotoViewer } from '@/components/photo-viewer'
import { Button, PageHead } from '@/components/ui'
import { amenities, facilities } from '@/lib/site'

export const metadata = { title: 'Facilities & Amenities', description: 'High-speed Wi-Fi, meeting rooms, phone booths, coffee bar, parking and more at Worksmith in Gachibowli.', alternates: { canonical: '/facilities/' } }

const others = ['High-speed Wi-Fi', 'Printing and scanning', '24/7 member access', 'Secure lockers', 'Dedicated parking', 'Event space'].map(n => amenities.find(a => a[1] === n)!)

export default function Facilities() {
  return (
    <>
      <div className="shell pb-16"><PageHead crumbs={[['Facilities']]} title="Facilities and amenities" text="Everything around your desk, from quiet rooms to the pool table. Choose a space to see its photos." /><div className="mt-6"><PhotoViewer /></div></div>
      <section className="border-y border-line bg-mist py-16"><div className="shell"><h2 className="text-[2rem]">Designed around your workday</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">{facilities.map(f => <li key={f.title} className="zoom rounded-xl border border-line bg-white"><div className="relative aspect-3/2 overflow-hidden"><Image src={`/images/${f.image}`} alt={f.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 420px" className="object-cover" /></div><div className="flex gap-3 p-4.5"><Icon name={f.icon} className="size-6 text-brand" /><div><h3 className="text-[1.19rem]">{f.title}</h3><p className="mt-1 text-[0.95rem] text-body">{f.text}</p></div></div></li>)}</ul></div></section>
      <section className="shell py-16 lg:pb-20"><h2 className="text-[2rem]">Also here for you</h2>
        <ul className="mt-3 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{others.map(([icon, label]) => <li key={label} className="flex items-center gap-3.5 border-b border-line py-4 text-[1.05rem] font-medium"><Icon name={icon} className="size-6 text-brand" />{label}</li>)}</ul>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4.5 rounded-xl bg-tint p-7"><div><h2 className="text-2xl">Come and see it first</h2><p className="mt-1">Choose a day and time, and our team confirms it.</p></div><Button href="/book-a-tour/">Book a Tour</Button></div></section>
    </>
  )
}
