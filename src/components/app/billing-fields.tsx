import { Field, input } from './kit'

export type BillingValues = { billing_name?: string | null; gstin?: string | null; billing_address?: string | null }

export const BillingFields = ({ value = {}, nameLabel = 'Business name' }: { value?: BillingValues; nameLabel?: string }) => (
  <>
    <Field label={nameLabel}><input name="billing_name" maxLength={160} autoComplete="organization" defaultValue={value.billing_name ?? ''} className={input} /></Field>
    <Field label="GSTIN (optional)"><input name="gstin" maxLength={20} autoCapitalize="characters" spellCheck={false} defaultValue={value.gstin ?? ''} className={`${input} uppercase`} /></Field>
    <Field label="Billing address"><textarea name="billing_address" rows={2} maxLength={400} autoComplete="street-address" defaultValue={value.billing_address ?? ''} className={input} /></Field>
  </>
)
