import { PageTitle } from '@/components/app/kit'
import { PostForm } from '@/components/app/post-form'
import { requireAdmin } from '@/lib/auth'

export default async function NewPost() {
  await requireAdmin()
  return <><PageTitle>New post</PageTitle><PostForm /></>
}
