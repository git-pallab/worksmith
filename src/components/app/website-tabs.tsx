import { Tabs } from './kit'

const items = [['posts', 'Blog', ''], ['questions', 'Questions', 'questions/'], ['plans', 'Plans', 'plans/'], ['contact', 'Contact details', 'contact/'], ['legal', 'Legal pages', 'legal/']]
export const WebsiteTabs = ({ current }: { current: string }) => <Tabs label="Website pages" current={current} items={items.map(([key, label, path]) => ({ key, label, href: `/staff/website/${path}` }))} />
