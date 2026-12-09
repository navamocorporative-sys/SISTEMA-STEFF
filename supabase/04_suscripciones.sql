-- =====================================================================
--  SISTEMA STEFF — Suscripciones (varias cuentas / negocios)
--  Ejecutar UNA sola vez, DESPUÉS de 01, 02 y 03.
--  Conserva toda la información que ya existe: queda en la cuenta principal.
-- =====================================================================

-- ---------------------------------------------------------------------
--  1. Planes y cuentas
-- ---------------------------------------------------------------------
create table if not exists public.plans (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  description    text not null default '',
  benefits       text[] not null default '{}',
  price          numeric(12, 2) not null default 0 check (price >= 0),
  duration_days  integer not null default 30 check (duration_days > 0),
  sort           integer not null default 0,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

create table if not exists public.accounts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  plan_id     uuid references public.plans (id) on delete set null,
  status      text not null default 'activa' check (status in ('activa', 'suspendida')),
  starts_on   date not null default current_date,
  expires_on  date,
  is_trial    boolean not null default false,
  phone       text not null default '',
  email       text not null default '',
  city        text not null default '',
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

insert into public.plans (name, description, benefits, price, duration_days, sort)
select * from (values
  ('Básico', 'Para empezar a organizar tu negocio.',
   array['Eventos, clientes y agenda', 'Contratos y guías de trabajo en PDF', 'Entregas y respaldos'], 0::numeric, 30, 1),
  ('Profesional', 'Para negocios con equipo de trabajo.',
   array['Todo lo del plan Básico', 'Usuarios para tu equipo', 'Finanzas, proveedores y publicidad'], 0::numeric, 90, 2),
  ('Premium', 'Todo el sistema por un año.',
   array['Todo lo del plan Profesional', 'Atención prioritaria por WhatsApp', 'Acceso por 12 meses'], 0::numeric, 365, 3)
) as v(name, description, benefits, price, duration_days, sort)
where not exists (select 1 from public.plans);

-- Cuenta principal (tu negocio) con toda la información actual
insert into public.accounts (name, status, expires_on)
select coalesce((select nullif(business_name, '') from public.settings limit 1), 'STEFF'), 'activa', null
where not exists (select 1 from public.accounts);

-- ---------------------------------------------------------------------
--  2. Perfiles ligados a una cuenta
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists account_id uuid references public.accounts (id) on delete cascade;
alter table public.profiles add column if not exists is_platform_admin boolean not null default false;

update public.profiles
   set account_id = (select id from public.accounts order by created_at limit 1)
 where account_id is null;

-- Solo la primera vez: los administradores de la cuenta principal (STEFF) son dueños de la plataforma.
-- Si el archivo se vuelve a ejecutar no se le da este permiso a nadie más.
update public.profiles set is_platform_admin = true
 where role = 'admin'
   and account_id = (select id from public.accounts order by created_at limit 1)
   and not exists (select 1 from public.profiles where is_platform_admin);

create index if not exists profiles_account_idx on public.profiles (account_id);

-- ---------------------------------------------------------------------
--  3. Funciones de seguridad
-- ---------------------------------------------------------------------
create or replace function public.current_account_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select account_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.active and p.is_platform_admin);
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.profiles p
      join public.accounts a on a.id = p.account_id
     where p.id = auth.uid()
       and p.active
       and (p.is_platform_admin
            or (a.status = 'activa' and (a.expires_on is null or a.expires_on >= current_date)))
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_member()
     and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

grant execute on function public.current_account_id() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;

-- ---------------------------------------------------------------------
--  4. Cada tabla de datos pertenece a una cuenta
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  main uuid := (select id from public.accounts order by created_at limit 1);
begin
  foreach t in array array['settings', 'clients', 'client_notes', 'staff', 'events', 'event_payments', 'assignments',
                           'family_members', 'equipment', 'equipment_checkouts', 'backups', 'deliveries', 'suppliers',
                           'expenses', 'contract_templates', 'contracts', 'guide_templates', 'ad_campaigns',
                           'moodboard_items', 'wa_messages']
  loop
    execute format('alter table public.%I add column if not exists account_id uuid references public.accounts (id) on delete cascade', t);
    execute format('update public.%I set account_id = %L where account_id is null', t, main);
    execute format('alter table public.%I alter column account_id set not null', t);
    execute format('alter table public.%I alter column account_id set default public.current_account_id()', t);
    execute format('create index if not exists %I on public.%I (account_id)', t || '_account_idx', t);
  end loop;
end $$;

-- Configuración: una fila por cuenta
alter table public.settings drop constraint if exists settings_id_check;
create sequence if not exists public.settings_id_seq start with 1000 owned by public.settings.id;
alter table public.settings alter column id set default nextval('public.settings_id_seq');
create unique index if not exists settings_account_unique on public.settings (account_id);

-- Número de proyecto y plantillas predeterminadas: únicos por cuenta
alter table public.events drop constraint if exists events_project_number_key;
create unique index if not exists events_account_project_unique on public.events (account_id, project_number);
drop index if exists public.contract_templates_one_default;
create unique index if not exists contract_templates_one_default_per_account on public.contract_templates (account_id) where is_default;
drop index if exists public.guide_templates_one_default;
create unique index if not exists guide_templates_one_default_per_account on public.guide_templates (account_id) where is_default;

-- Coordenadas para el mapa de eventos
alter table public.events add column if not exists lat double precision;
alter table public.events add column if not exists lng double precision;

-- ---------------------------------------------------------------------
--  5. Uso del sistema, términos aceptados y opiniones
-- ---------------------------------------------------------------------
create table if not exists public.usage_events (
  id          bigint generated always as identity primary key,
  account_id  uuid not null default public.current_account_id() references public.accounts (id) on delete cascade,
  user_id     uuid default auth.uid() references public.profiles (id) on delete set null,
  kind        text not null default 'page' check (kind in ('page', 'action')),
  name        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists usage_events_account_idx on public.usage_events (account_id, created_at);

create table if not exists public.legal_acceptances (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  account_id  uuid not null default public.current_account_id() references public.accounts (id) on delete cascade,
  version     text not null,
  user_agent  text not null default '',
  accepted_at timestamptz not null default now(),
  unique (user_id, version)
);

create table if not exists public.feedback (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null default public.current_account_id() references public.accounts (id) on delete cascade,
  user_id          uuid default auth.uid() references public.profiles (id) on delete set null,
  rating           integer check (rating between 1 and 5),
  likes            text not null default '',
  improvements     text not null default '',
  recommendations  text not null default '',
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  6. Seguridad (RLS): cada negocio solo ve su propia información
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname from pg_policies
     where schemaname = 'public'
       and tablename in ('profiles', 'settings', 'clients', 'client_notes', 'staff', 'events', 'event_payments', 'assignments',
                         'family_members', 'equipment', 'equipment_checkouts', 'backups', 'deliveries', 'suppliers', 'expenses',
                         'contract_templates', 'contracts', 'guide_templates', 'ad_campaigns', 'moodboard_items', 'wa_messages',
                         'plans', 'accounts', 'usage_events', 'legal_acceptances', 'feedback')
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- Perfiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or (account_id = public.current_account_id() and public.is_member()));
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin() and account_id = public.current_account_id())
  with check (public.is_admin() and account_id = public.current_account_id());

-- Nadie puede moverse de cuenta ni hacerse administrador de la plataforma desde la app
create or replace function public.guard_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_platform_admin() then
    return new;
  end if;
  if new.account_id is distinct from old.account_id or new.is_platform_admin is distinct from old.is_platform_admin then
    raise exception 'No tienes permiso para cambiar la cuenta o el tipo de administrador.';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile_changes();

-- Tablas que cualquier usuario activo de la cuenta puede leer y modificar
do $$
declare t text;
begin
  foreach t in array array['clients', 'client_notes', 'events', 'equipment', 'equipment_checkouts', 'backups', 'deliveries', 'wa_messages']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (account_id = public.current_account_id() and public.is_member())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (account_id = public.current_account_id() and public.is_member())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (account_id = public.current_account_id() and public.is_member()) with check (account_id = public.current_account_id() and public.is_member())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (account_id = public.current_account_id() and public.is_member())', t || '_delete', t);
  end loop;
end $$;

-- Tablas que todos en la cuenta leen pero solo el administrador de la cuenta modifica
do $$
declare t text;
begin
  foreach t in array array['settings', 'staff', 'assignments', 'family_members', 'suppliers', 'contract_templates', 'contracts',
                           'guide_templates', 'ad_campaigns', 'moodboard_items']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (account_id = public.current_account_id() and public.is_member())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (account_id = public.current_account_id() and public.is_admin())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (account_id = public.current_account_id() and public.is_admin()) with check (account_id = public.current_account_id() and public.is_admin())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (account_id = public.current_account_id() and public.is_admin())', t || '_delete', t);
  end loop;
end $$;

-- Dinero: solo el administrador de la cuenta
do $$
declare t text;
begin
  foreach t in array array['event_payments', 'expenses']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (account_id = public.current_account_id() and public.is_admin())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (account_id = public.current_account_id() and public.is_admin())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (account_id = public.current_account_id() and public.is_admin()) with check (account_id = public.current_account_id() and public.is_admin())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (account_id = public.current_account_id() and public.is_admin())', t || '_delete', t);
  end loop;
end $$;

-- Planes y cuentas
alter table public.plans enable row level security;
alter table public.accounts enable row level security;
alter table public.usage_events enable row level security;
alter table public.legal_acceptances enable row level security;
alter table public.feedback enable row level security;

create policy plans_select on public.plans for select to authenticated using (true);
create policy plans_write on public.plans for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy accounts_select on public.accounts for select to authenticated
  using (id = public.current_account_id() or public.is_platform_admin());
create policy accounts_write on public.accounts for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy usage_insert on public.usage_events for insert to authenticated
  with check (account_id = public.current_account_id() and user_id = auth.uid());
create policy usage_select on public.usage_events for select to authenticated using (public.is_platform_admin());

create policy legal_insert on public.legal_acceptances for insert to authenticated
  with check (user_id = auth.uid() and account_id = public.current_account_id());
create policy legal_select on public.legal_acceptances for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin());

create policy feedback_insert on public.feedback for insert to authenticated
  with check (account_id = public.current_account_id() and user_id = auth.uid());
create policy feedback_select on public.feedback for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin());

grant select, insert, update, delete on public.plans, public.accounts to authenticated;
grant select, insert on public.usage_events, public.legal_acceptances, public.feedback to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Archivos: cada cuenta solo puede abrir lo que subió su propio equipo
drop policy if exists steff_storage_select on storage.objects;
drop policy if exists steff_storage_insert on storage.objects;
drop policy if exists steff_storage_update on storage.objects;
drop policy if exists steff_storage_delete on storage.objects;

create or replace function public.storage_object_in_my_account(p_owner text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id::text = p_owner and p.account_id = public.current_account_id());
$$;
grant execute on function public.storage_object_in_my_account(text) to authenticated;

create policy steff_storage_select on storage.objects for select to authenticated
  using (bucket_id in ('media', 'documentos') and public.is_member()
         and public.storage_object_in_my_account(coalesce(owner_id, owner::text)));
create policy steff_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('media', 'documentos') and public.is_member());
create policy steff_storage_update on storage.objects for update to authenticated
  using (bucket_id in ('media', 'documentos') and public.is_member()
         and public.storage_object_in_my_account(coalesce(owner_id, owner::text)));
create policy steff_storage_delete on storage.objects for delete to authenticated
  using (bucket_id in ('media', 'documentos') and public.is_member()
         and public.storage_object_in_my_account(coalesce(owner_id, owner::text)));

-- ---------------------------------------------------------------------
--  7. Creación de usuarios por cuenta
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account  uuid := nullif(new.raw_app_meta_data ->> 'steff_account', '')::uuid;
  v_first    boolean := not exists (select 1 from public.profiles where is_platform_admin);
  v_username text;
begin
  v_username := lower(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1), 'usuario'));
  if exists (select 1 from public.profiles where username = v_username) then
    v_username := v_username || '-' || left(new.id::text, 4);
  end if;

  if v_account is null and v_first then
    insert into public.accounts (name) values ('Mi negocio') returning id into v_account;
  end if;

  insert into public.profiles (id, username, full_name, role, active, account_id, is_platform_admin)
  values (
    new.id,
    v_username,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when v_first then 'admin' else coalesce(nullif(new.raw_app_meta_data ->> 'steff_role', ''), 'colaborador') end,
    case when v_first then true else coalesce((new.raw_app_meta_data ->> 'steff_active')::boolean, false) end,
    v_account,
    v_first
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop function if exists public._steff_create_auth_user(text, text, text, text);

create or replace function public._steff_create_auth_user(
  p_username  text,
  p_password  text,
  p_full_name text,
  p_role      text,
  p_account   uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
declare
  v_id       uuid := gen_random_uuid();
  v_username text := lower(trim(p_username));
  v_email    text;
  v_account  uuid := coalesce(p_account, (select id from public.accounts order by created_at limit 1));
begin
  if v_username !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'El usuario debe tener de 3 a 30 caracteres (letras, números, punto, guion).';
  end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres.';
  end if;
  if p_role not in ('admin', 'colaborador') then
    raise exception 'Rol inválido.';
  end if;

  v_email := v_username || '@steff.app';
  if exists (select 1 from auth.users where email = v_email)
     or exists (select 1 from public.profiles where username = v_username) then
    raise exception 'El usuario "%" ya existe.', v_username;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token,
    is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                       'steff_role', p_role, 'steff_active', true, 'steff_account', v_account),
    jsonb_build_object('username', v_username, 'full_name', coalesce(p_full_name, '')),
    now(), now(),
    '', '', '', '',
    '', '', '', '',
    false, false
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  update public.profiles
     set role = p_role, active = true, full_name = coalesce(p_full_name, ''), username = v_username, account_id = v_account
   where id = v_id;

  return v_id;
end;
$$;
revoke all on function public._steff_create_auth_user(text, text, text, text, uuid) from public, anon, authenticated;

-- Administrador de un negocio crea usuarios para su propio equipo
create or replace function public.admin_create_user(p_username text, p_password text, p_full_name text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede crear usuarios.';
  end if;
  return public._steff_create_auth_user(p_username, p_password, p_full_name, p_role, public.current_account_id());
end;
$$;

create or replace function public.admin_set_password(p_user_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede cambiar contraseñas de otros usuarios.';
  end if;
  if not public.is_platform_admin()
     and not exists (select 1 from public.profiles where id = p_user_id and account_id = public.current_account_id()) then
    raise exception 'Ese usuario no pertenece a tu negocio.';
  end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres.';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user_id;
end;
$$;

create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede eliminar usuarios.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'No puedes eliminar tu propio usuario.';
  end if;
  if not public.is_platform_admin()
     and not exists (select 1 from public.profiles where id = p_user_id and account_id = public.current_account_id()) then
    raise exception 'Ese usuario no pertenece a tu negocio.';
  end if;
  delete from auth.users where id = p_user_id;
end;
$$;

-- ---------------------------------------------------------------------
--  8. Funciones del panel de suscriptores (solo administrador de la plataforma)
-- ---------------------------------------------------------------------
create or replace function public.platform_create_account(
  p_business  text,
  p_username  text,
  p_password  text,
  p_full_name text,
  p_phone     text,
  p_email     text,
  p_city      text,
  p_plan      uuid,
  p_days      integer,
  p_trial     boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account uuid;
  v_src     uuid := public.current_account_id();
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador de la plataforma puede crear suscriptores.';
  end if;
  if coalesce(trim(p_business), '') = '' then
    raise exception 'Escribe el nombre del negocio.';
  end if;
  if coalesce(p_days, 0) <= 0 then
    raise exception 'Los días de suscripción deben ser mayores a cero.';
  end if;

  insert into public.accounts (name, plan_id, status, starts_on, expires_on, is_trial, phone, email, city)
  values (trim(p_business), p_plan, 'activa', current_date, current_date + p_days, coalesce(p_trial, false),
          coalesce(p_phone, ''), coalesce(p_email, ''), coalesce(p_city, ''))
  returning id into v_account;

  insert into public.settings (account_id, business_name, city, phone, email)
  values (v_account, trim(p_business), coalesce(nullif(p_city, ''), 'Hermosillo, Sonora'), coalesce(p_phone, ''), coalesce(p_email, ''));

  insert into public.contract_templates (account_id, name, is_default, content)
  select v_account, name, true, content from public.contract_templates
   where account_id = v_src and is_default limit 1;

  insert into public.guide_templates (account_id, name, is_default, content)
  select v_account, name, true, content from public.guide_templates
   where account_id = v_src and is_default limit 1;

  perform public._steff_create_auth_user(p_username, p_password, p_full_name, 'admin', v_account);
  return v_account;
end;
$$;

create or replace function public.platform_update_account(
  p_id       uuid,
  p_name     text,
  p_plan     uuid,
  p_status   text,
  p_expires  date,
  p_trial    boolean,
  p_phone    text,
  p_email    text,
  p_city     text,
  p_notes    text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador de la plataforma puede modificar suscripciones.';
  end if;
  if p_status not in ('activa', 'suspendida') then
    raise exception 'Estatus inválido.';
  end if;
  update public.accounts
     set name = coalesce(nullif(trim(p_name), ''), name), plan_id = p_plan, status = p_status, expires_on = p_expires,
         is_trial = coalesce(p_trial, false), phone = coalesce(p_phone, ''), email = coalesce(p_email, ''),
         city = coalesce(p_city, ''), notes = coalesce(p_notes, '')
   where id = p_id;
end;
$$;

-- Resumen de todos los suscriptores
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
             a.plan_id, p.name as plan_name,
             (a.id = public.current_account_id()) as is_mine,
             (select username from public.profiles where account_id = a.id and role = 'admin' order by created_at limit 1) as owner_username,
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

-- Detalle de un suscriptor
create or replace function public.platform_account_detail(p_id uuid)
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
  return jsonb_build_object(
    'users', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'username', username, 'full_name', full_name, 'role', role, 'active', active, 'created_at', created_at) order by created_at)
                         from public.profiles where account_id = p_id), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'full_name', full_name, 'phone', phone, 'roles', roles, 'status', status) order by full_name)
                         from public.staff where account_id = p_id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'project_number', e.project_number, 'event_type', e.event_type, 'event_date', e.event_date,
                                                           'status', e.status, 'place', coalesce(nullif(e.evento_place, ''), nullif(e.misa_place, ''), e.sesion_place),
                                                           'client', c.full_name, 'total', e.total_amount) order by e.event_date desc)
                          from public.events e left join public.clients c on c.id = e.client_id where e.account_id = p_id), '[]'::jsonb),
    'usage', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc)
                         from (select name, count(*) n from public.usage_events where account_id = p_id and kind = 'page'
                                group by name) u), '[]'::jsonb),
    'actions', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc)
                           from (select name, count(*) n from public.usage_events where account_id = p_id and kind = 'action'
                                  group by name) u), '[]'::jsonb),
    'counts', jsonb_build_object(
       'clients', (select count(*) from public.clients where account_id = p_id),
       'contracts', (select count(*) from public.contracts where account_id = p_id),
       'deliveries_pending', (select count(*) from public.deliveries where account_id = p_id and status <> 'entregado'),
       'equipment', (select count(*) from public.equipment where account_id = p_id)
    )
  );
end;
$$;

-- Uso del sistema (gráficas)
create or replace function public.platform_usage(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from timestamptz := now() - make_interval(days => greatest(coalesce(p_days, 30), 1));
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador de la plataforma.';
  end if;
  return jsonb_build_object(
    'by_module', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc)
                            from (select name, count(*) n from public.usage_events where kind = 'page' and created_at >= v_from group by name) x), '[]'::jsonb),
    'by_action', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc)
                            from (select name, count(*) n from public.usage_events where kind = 'action' and created_at >= v_from group by name) x), '[]'::jsonb),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'count', n) order by d)
                         from (select (created_at at time zone 'America/Hermosillo')::date d, count(*) n
                                 from public.usage_events where created_at >= v_from group by 1) x), '[]'::jsonb),
    'by_account', coalesce((select jsonb_agg(jsonb_build_object('name', a.name, 'count', x.n) order by x.n desc)
                             from (select account_id, count(*) n from public.usage_events where created_at >= v_from group by account_id) x
                             join public.accounts a on a.id = x.account_id), '[]'::jsonb),
    'events_by_account', coalesce((select jsonb_agg(jsonb_build_object('name', a.name, 'count', x.n) order by x.n desc)
                             from (select account_id, count(*) n from public.events group by account_id) x
                             join public.accounts a on a.id = x.account_id), '[]'::jsonb)
  );
end;
$$;

-- Eventos de todos los suscriptores para el mapa
create or replace function public.platform_events_map()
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
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'account', a.name, 'account_id', a.id, 'event_type', e.event_type, 'event_date', e.event_date,
      'project_number', e.project_number, 'lat', e.lat, 'lng', e.lng,
      'place', coalesce(nullif(e.evento_place, ''), nullif(e.misa_place, ''), e.sesion_place),
      'maps_url', coalesce(nullif(e.evento_maps_url, ''), nullif(e.misa_maps_url, ''), e.sesion_maps_url),
      'city', coalesce(nullif(s.city, ''), nullif(a.city, ''), 'Hermosillo, Sonora')
    ) order by e.event_date desc)
    from public.events e
    join public.accounts a on a.id = e.account_id
    left join public.settings s on s.account_id = a.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.platform_set_event_coords(p_event uuid, p_lat double precision, p_lng double precision)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador de la plataforma.';
  end if;
  update public.events set lat = p_lat, lng = p_lng where id = p_event;
end;
$$;

-- Opiniones y aceptaciones de términos (con nombre del negocio y usuario)
create or replace function public.platform_feedback()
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
    select jsonb_agg(jsonb_build_object('id', f.id, 'account', a.name, 'username', p.username, 'full_name', p.full_name,
                                        'rating', f.rating, 'likes', f.likes, 'improvements', f.improvements,
                                        'recommendations', f.recommendations, 'created_at', f.created_at) order by f.created_at desc)
      from public.feedback f
      join public.accounts a on a.id = f.account_id
      left join public.profiles p on p.id = f.user_id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.platform_acceptances()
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
    select jsonb_agg(jsonb_build_object('id', l.id, 'account', a.name, 'username', p.username, 'full_name', p.full_name,
                                        'version', l.version, 'user_agent', l.user_agent, 'accepted_at', l.accepted_at) order by l.accepted_at desc)
      from public.legal_acceptances l
      join public.accounts a on a.id = l.account_id
      left join public.profiles p on p.id = l.user_id
  ), '[]'::jsonb);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'platform_create_account(text, text, text, text, text, text, text, uuid, integer, boolean)',
    'platform_update_account(uuid, text, uuid, text, date, boolean, text, text, text, text)',
    'platform_overview()', 'platform_account_detail(uuid)', 'platform_usage(integer)', 'platform_events_map()',
    'platform_set_event_coords(uuid, double precision, double precision)', 'platform_feedback()', 'platform_acceptances()',
    'admin_create_user(text, text, text, text)', 'admin_set_password(uuid, text)', 'admin_delete_user(uuid)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
