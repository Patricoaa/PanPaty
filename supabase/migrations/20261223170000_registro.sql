-- Cada persona se registra sola al entrar con Google. La primera queda
-- aceptada; a las siguientes las acepta alguien que ya esté dentro.
begin;

alter table public.miembros add column aceptado boolean not null default false;
-- Quienes ya estaban en la lista tenían permiso.
update public.miembros set aceptado = true;

-- Correo de Google de quien tiene la sesión; vacío si entró por otra vía.
create function privado.mi_correo() returns text
language sql stable security definer set search_path = ''
as $$
  select lower(i.email) from auth.identities i
  where i.user_id = auth.uid() and i.provider = 'google'
  limit 1
$$;

revoke all on function privado.mi_correo() from public;
grant execute on function privado.mi_correo() to authenticated;

create or replace function privado.es_miembro() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.miembros where correo = privado.mi_correo() and aceptado
  )
$$;

-- La app la llama al entrar. Responde si la persona ya está aceptada.
create function public.registrarme() returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  mio text := privado.mi_correo();
begin
  if mio is null then
    return false;
  end if;
  if not exists (select 1 from public.miembros where correo = mio) then
    -- El bloqueo evita que dos personas a la vez queden como la primera.
    lock table public.miembros in share row exclusive mode;
    insert into public.miembros (correo, aceptado)
      values (mio, not exists (select 1 from public.miembros where aceptado))
      on conflict do nothing;
  end if;
  return privado.es_miembro();
end
$$;

revoke all on function public.registrarme() from public, anon;
grant execute on function public.registrarme() to authenticated;

-- Los miembros aceptan o quitan a otras personas, pero no a sí mismos: así
-- siempre queda alguien dentro.
grant update (aceptado), delete on public.miembros to authenticated;
create policy "los miembros aceptan a otros" on public.miembros
  for update to authenticated
  using ((select privado.es_miembro()) and correo <> (select privado.mi_correo()))
  with check ((select privado.es_miembro()));
create policy "los miembros quitan a otros" on public.miembros
  for delete to authenticated
  using ((select privado.es_miembro()) and correo <> (select privado.mi_correo()));

commit;
