-- =====================================================================
-- STEFF · 06 Eliminar suscriptores
-- Ejecutar en Supabase → SQL Editor. Se puede ejecutar más de una vez.
--
-- Borra para siempre un negocio suscriptor: su información (eventos,
-- clientes, contratos, equipo, finanzas, etc.) y los usuarios con los
-- que entraban. No se puede borrar tu propio negocio.
-- =====================================================================

create or replace function public.platform_delete_account(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_users uuid[];
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador de la plataforma puede eliminar suscriptores.';
  end if;
  if p_id = public.current_account_id() then
    raise exception 'No puedes eliminar tu propio negocio.';
  end if;
  if exists (select 1 from public.profiles where account_id = p_id and is_platform_admin) then
    raise exception 'Ese negocio tiene un administrador de la plataforma; no se puede eliminar.';
  end if;
  if not exists (select 1 from public.accounts where id = p_id) then
    raise exception 'Ese suscriptor ya no existe.';
  end if;

  select coalesce(array_agg(id), '{}') into v_users from public.profiles where account_id = p_id;

  -- Al borrar el negocio se borra en cascada toda su información y sus perfiles
  delete from public.accounts where id = p_id;
  -- y después sus accesos (usuarios de inicio de sesión)
  delete from auth.users where id = any (v_users);
end;
$$;
revoke all on function public.platform_delete_account(uuid) from public, anon;
grant execute on function public.platform_delete_account(uuid) to authenticated;

notify pgrst, 'reload schema';
