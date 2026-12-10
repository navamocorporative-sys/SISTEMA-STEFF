-- =====================================================================
-- STEFF · 05 Registro de suscriptores (crear cuenta y Google)
-- Ejecutar en Supabase → SQL Editor después de 04_suscripciones.sql.
-- Se puede ejecutar más de una vez sin perder información.
--
-- Cuando alguien crea su cuenta desde la pantalla de inicio (con correo
-- o con Google) se crea su propio negocio con 90 días gratis y el plan
-- marcado como "plan para registros nuevos".
-- =====================================================================

-- De dónde vino cada suscriptor y si le falta completar sus datos
alter table public.accounts add column if not exists signup_source text not null default 'admin';
alter table public.accounts drop constraint if exists accounts_signup_source_check;
alter table public.accounts add constraint accounts_signup_source_check check (signup_source in ('admin', 'registro', 'google'));
alter table public.accounts add column if not exists needs_setup boolean not null default false;

-- Plan que reciben los registros nuevos
alter table public.plans add column if not exists is_signup_default boolean not null default false;
update public.plans set is_signup_default = true
 where id = coalesce(
         (select id from public.plans where active and name ilike 'premium' limit 1),
         (select id from public.plans where active order by sort, name limit 1))
   and not exists (select 1 from public.plans where is_signup_default);

-- Días gratis para los registros nuevos
create or replace function public.steff_signup_trial_days()
returns integer language sql immutable as $$ select 90 $$;

-- Crea el negocio de alguien que se registró solo
create or replace function public._steff_signup_account(
  p_business text,
  p_source   text,
  p_phone    text,
  p_city     text,
  p_email    text,
  p_setup    boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account uuid;
  v_src     uuid := (select id from public.accounts order by created_at limit 1);
  v_plan    uuid := (select id from public.plans where is_signup_default and active order by sort limit 1);
begin
  insert into public.accounts (name, plan_id, status, starts_on, expires_on, is_trial, phone, email, city, signup_source, needs_setup)
  values (coalesce(nullif(trim(p_business), ''), 'Mi negocio'), v_plan, 'activa', current_date,
          current_date + public.steff_signup_trial_days(), true,
          coalesce(p_phone, ''), coalesce(p_email, ''), coalesce(p_city, ''), p_source, p_setup)
  returning id into v_account;

  insert into public.settings (account_id, business_name, city, phone, email)
  values (v_account, coalesce(nullif(trim(p_business), ''), 'Mi negocio'),
          coalesce(nullif(p_city, ''), 'Hermosillo, Sonora'), coalesce(p_phone, ''), coalesce(p_email, ''));

  insert into public.contract_templates (account_id, name, is_default, content)
  select v_account, name, true, content from public.contract_templates
   where account_id = v_src and is_default limit 1;

  insert into public.guide_templates (account_id, name, is_default, content)
  select v_account, name, true, content from public.guide_templates
   where account_id = v_src and is_default limit 1;

  return v_account;
end;
$$;
revoke all on function public._steff_signup_account(text, text, text, text, text, boolean) from public, anon, authenticated;

-- Nuevo usuario de Auth → perfil (y negocio, si se registró solo)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account  uuid := nullif(new.raw_app_meta_data ->> 'steff_account', '')::uuid;
  v_first    boolean := not exists (select 1 from public.profiles where is_platform_admin);
  v_signup   boolean := false;
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
  v_meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name     text := coalesce(nullif(v_meta ->> 'full_name', ''), nullif(v_meta ->> 'name', ''), '');
  v_business text := nullif(trim(v_meta ->> 'business_name'), '');
  v_username text;
begin
  if v_account is null and not v_first then
    -- Registro desde la pantalla de inicio (correo o Google)
    if lower(coalesce(new.email, '')) like '%@steff.app' then
      raise exception 'Ese correo no se puede usar para registrarse.';
    end if;
    v_signup := true;
    v_username := lower(new.email);
  else
    v_username := lower(coalesce(nullif(v_meta ->> 'username', ''), split_part(new.email, '@', 1), 'usuario'));
  end if;

  if v_username is null or v_username = '' then
    v_username := 'usuario';
  end if;
  if exists (select 1 from public.profiles where username = v_username) then
    v_username := v_username || '-' || left(new.id::text, 4);
  end if;

  if v_signup then
    v_account := public._steff_signup_account(
      coalesce(v_business, case when v_name <> '' then v_name else split_part(new.email, '@', 1) end),
      case when v_provider = 'google' then 'google' else 'registro' end,
      v_meta ->> 'phone',
      v_meta ->> 'city',
      new.email,
      v_business is null
    );
  elsif v_account is null and v_first then
    insert into public.accounts (name) values ('Mi negocio') returning id into v_account;
  end if;

  insert into public.profiles (id, username, full_name, role, active, account_id, is_platform_admin)
  values (
    new.id,
    v_username,
    v_name,
    case when v_first or v_signup then 'admin' else coalesce(nullif(new.raw_app_meta_data ->> 'steff_role', ''), 'colaborador') end,
    case when v_first or v_signup then true else coalesce((new.raw_app_meta_data ->> 'steff_active')::boolean, false) end,
    v_account,
    v_first
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- El suscriptor completa los datos de su negocio (primera vez con Google)
create or replace function public.complete_account_setup(p_business text, p_phone text, p_city text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account uuid := public.current_account_id();
begin
  if v_account is null or not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'No autorizado.';
  end if;
  if coalesce(trim(p_business), '') = '' then
    raise exception 'Escribe el nombre de tu negocio.';
  end if;
  update public.accounts
     set name = trim(p_business), phone = coalesce(p_phone, ''), city = coalesce(p_city, ''), needs_setup = false
   where id = v_account;
  update public.settings
     set business_name = trim(p_business), phone = coalesce(p_phone, ''),
         city = coalesce(nullif(p_city, ''), city)
   where account_id = v_account;
end;
$$;
revoke all on function public.complete_account_setup(text, text, text) from public, anon;
grant execute on function public.complete_account_setup(text, text, text) to authenticated;

-- Resumen para el administrador: ahora incluye cómo se registró y su correo
create or replace function public.platform_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador de la plataforma.';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.created_at desc)
    from (
      select a.id, a.name, a.status, a.starts_on, a.expires_on, a.is_trial, a.phone, a.email, a.city, a.notes, a.created_at,
             a.plan_id, p.name as plan_name, a.signup_source, a.needs_setup,
             (a.id = public.current_account_id()) as is_mine,
             (select username from public.profiles where account_id = a.id and role = 'admin' order by created_at limit 1) as owner_username,
             (select full_name from public.profiles where account_id = a.id and role = 'admin' order by created_at limit 1) as owner_name,
             (select u.email from public.profiles pr join auth.users u on u.id = pr.id
               where pr.account_id = a.id and pr.role = 'admin' order by pr.created_at limit 1) as owner_email,
             (select count(*) from public.profiles where account_id = a.id) as users_count,
             (select count(*) from public.staff where account_id = a.id) as staff_count,
             (select count(*) from public.events where account_id = a.id) as events_count,
             (select count(*) from public.clients where account_id = a.id) as clients_count,
             (select count(*) from public.contracts where account_id = a.id) as contracts_count,
             (select count(*) from public.usage_events where account_id = a.id and created_at > now() - interval '30 days') as usage_30d,
             (select max(created_at) from public.usage_events where account_id = a.id) as last_activity
        from public.accounts a
        left join public.plans p on p.id = a.plan_id
    ) x
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.platform_overview() from public, anon;
grant execute on function public.platform_overview() to authenticated;

notify pgrst, 'reload schema';
