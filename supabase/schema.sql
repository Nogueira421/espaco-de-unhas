-- Minhas Unhas: tabela da nuvem.
-- Cole tudo no Supabase em SQL Editor > New query e clique em Run. Pode rodar de novo sem problema.

-- Uma linha por registro do app (cliente, horário, foto, gasto...). Cada conta só vê as suas.
create table if not exists public.registros (
  user_id       uuid        not null references auth.users (id) on delete cascade,
  colecao       text        not null check (colecao in ('clientes','atendimentos','config','espera','bloqueios','fotos','gastos')),
  id            text        not null,
  dados         jsonb,
  excluido      boolean     not null default false,
  alterado_em   timestamptz not null,               -- quando mudou no celular
  atualizado_em timestamptz not null default now(), -- quando chegou na nuvem
  primary key (user_id, colecao, id)
);

create index if not exists registros_novidades on public.registros (user_id, atualizado_em);

-- Se chegar uma versão mais velha do que a guardada, fica a guardada.
-- E toda gravação recebe a hora da nuvem, que os aparelhos usam para saber o que é novo.
create or replace function public.registros_antes_de_gravar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.alterado_em < old.alterado_em then
    return old;
  end if;
  new.atualizado_em := clock_timestamp();
  return new;
end $$;

drop trigger if exists registros_antes_de_gravar on public.registros;
create trigger registros_antes_de_gravar
  before insert or update on public.registros
  for each row execute function public.registros_antes_de_gravar();

-- Segurança: só a dona da conta lê e grava as próprias linhas.
alter table public.registros enable row level security;

drop policy if exists "dona le" on public.registros;
drop policy if exists "dona cria" on public.registros;
drop policy if exists "dona altera" on public.registros;
drop policy if exists "dona apaga" on public.registros;

create policy "dona le"     on public.registros for select to authenticated using ((select auth.uid()) = user_id);
create policy "dona cria"   on public.registros for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dona altera" on public.registros for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dona apaga"  on public.registros for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.registros from anon;
grant select, insert, update, delete on public.registros to authenticated;
