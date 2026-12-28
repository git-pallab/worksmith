import Image from 'next/image'
import type { LeadKind } from '@/lib/lead-schema'
import { LeadForm } from './lead-form'
import { Eyebrow, PageHero } from './ui'

type Props = { hero: [string, string]; crumb: string; heroImage: string; eyebrow: string; title: string; text: string; image: string; kind: LeadKind; formTitle: string; space?: string }

export const FormPage = (p: Props) => (
  <>
    <PageHero title={p.hero[0]} accent={p.hero[1]} crumb={p.crumb} image={p.heroImage} />
    <section className="shell pt-16 lg:pt-28">
      <div className="mx-auto mb-12 max-w-3xl text-center"><Eyebrow className="justify-center">{p.eyebrow}</Eyebrow><h2 className="title">{p.title}</h2><p className="mt-5 leading-7 text-body">{p.text}</p></div>
      <div className="grid lg:grid-cols-[1.5fr_1fr]"><LeadForm kind={p.kind} title={p.formTitle} space={p.space} /><div className="relative hidden lg:block"><Image src={`/images/${p.image}`} alt="" fill sizes="520px" className="object-cover" /></div></div>
    </section>
  </>
)
