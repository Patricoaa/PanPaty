-- Se entra con Google, así que el permiso se da por correo y no por cuenta:
-- se puede agregar a alguien antes de que entre por primera vez.
begin;

drop policy "cada quien ve su fila" on public.miembros;
alter table public.miembros drop column usuario_id;
alter table public.miembros
  add column correo text primary key check (correo = lower(trim(correo)));

-- Exige que el correo venga de Google: una cuenta creada por otra vía con el
-- correo de un miembro no sirve para entrar.
create or replace function privado.es_miembro() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.identities i
    join public.miembros m on m.correo = lower(i.email)
    where i.user_id = auth.uid() and i.provider = 'google'
  )
$$;

create policy "los miembros ven la lista" on public.miembros
  for select to authenticated using ((select privado.es_miembro()));

commit;
