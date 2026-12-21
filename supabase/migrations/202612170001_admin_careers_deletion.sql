-- Give the designated admin full moderation deletion rights for Careers.
-- This is additive and does not change applicant/employer ownership rules.
drop policy if exists "designated admin deletes any careers post" on public.careers_posts;
create policy "designated admin deletes any careers post"
  on public.careers_posts for delete to authenticated
  using (lower(coalesce((select auth.jwt()->>'email'),'')) = 'princewillobongha@gmail.com');

drop policy if exists "designated admin deletes any careers application" on public.careers_applications;
create policy "designated admin deletes any careers application"
  on public.careers_applications for delete to authenticated
  using (lower(coalesce((select auth.jwt()->>'email'),'')) = 'princewillobongha@gmail.com');

drop policy if exists "designated admin deletes career CV files" on storage.objects;
create policy "designated admin deletes career CV files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'career-documents'
    and lower(coalesce((select auth.jwt()->>'email'),'')) = 'princewillobongha@gmail.com'
  );
