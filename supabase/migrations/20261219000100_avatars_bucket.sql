-- Public bucket for profile pictures. The mirror-image Edge Function copies pasted image links
-- here (service role, under <user id>/), so avatars keep loading even if the source site
-- blocks hotlinking or deletes the file. Reads are public by URL; nobody can list the bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
