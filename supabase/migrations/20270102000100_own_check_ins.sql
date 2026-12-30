-- Members see on their own pass when reception checked them in.
create policy "own check-ins" on public.check_ins for select to authenticated using (email = (select private.my_email()));
