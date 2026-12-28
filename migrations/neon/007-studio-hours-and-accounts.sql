-- Studio hours for every month: starts from 09:00 to 19:00, closed on Sundays, lunch 13:30-14:30,
-- and 30 minutes reserved after each appointment. Also links bookings to an optional customer account.
-- Existing bookings are not modified. Safe to run more than once. Apply BEFORE deploying the matching site version.
BEGIN;

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS user_id text;
CREATE INDEX IF NOT EXISTS bookings_user_date_idx ON public.bookings(user_id, date) WHERE user_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.nails_guard_booking()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  request_role text := nullif(current_setting('request.jwt.claims', true),'')::jsonb->>'role';
  headers jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  client_ip inet;
  phone_digits text;
  service public.services%rowtype;
  duration integer;
  start_minute integer;
  buffer constant integer := 30;
  lunch_start constant integer := 13*60+30;
  lunch_end constant integer := 14*60+30;
  is_admin boolean := coalesce(private.is_admin(), false);
  local_today date := (clock_timestamp() at time zone 'America/Sao_Paulo')::date;
begin
  -- Trigger-only entry point; RLS is enforced on the outer mutation.
  if TG_OP = 'UPDATE' and not is_admin then
    raise sqlstate 'PT403' using message = 'Somente a administradora pode editar agendamentos.';
  end if;
  if TG_OP = 'UPDATE' and new.id is distinct from old.id then
    raise sqlstate 'PT400' using message = 'O identificador não pode ser alterado.';
  end if;
  if request_role = 'authenticated' and nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub' is null then
    raise sqlstate 'PT401' using message = 'Sessão inválida.';
  end if;
  -- The account comes from the verified session, never from the visitor's input.
  -- The administrator may only carry over an account that already has bookings (new maintenance).
  if TG_OP = 'UPDATE' then
    new.user_id := old.user_id;
  elsif not is_admin then
    new.user_id := case when request_role = 'authenticated'
      then nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub' end;
  elsif new.user_id is not null and not exists (select 1 from public.bookings b where b.user_id = new.user_id) then
    raise sqlstate 'PT400' using message = 'Conta da cliente não encontrada.';
  end if;
  if TG_OP = 'INSERT' then
    if new.status <> 'scheduled' or new.paid_amount <> 0 or new.client_notes <> '' or new.cancellation_reason <> '' then
      raise sqlstate 'PT403' using message = 'Campos administrativos não permitidos na criação.';
    end if;
  else
    new.created_at := old.created_at;
    if new.status = 'cancelled' and length(btrim(new.cancellation_reason)) = 0 then
      raise sqlstate 'PT400' using message = 'Informe o motivo do cancelamento.';
    end if;
    if new.status in ('completed','no_show') and new.date::date > local_today then
      raise sqlstate 'PT400' using message = 'Não é possível concluir ou registrar falta em uma data futura.';
    end if;
    if old.status in ('completed','cancelled','no_show') and
       (new.service_id,new.date,new.time) is distinct from (old.service_id,old.date,old.time) then
      raise sqlstate 'PT400' using message = 'Preserve este atendimento no histórico. Use Nova manutenção.';
    end if;
    if (new.service_id,new.date,new.time) is not distinct from (old.service_id,old.date,old.time)
      and not (old.status in ('cancelled','no_show') and new.status not in ('cancelled','no_show')) then
      -- Status, notes, client corrections and ledger sync must work for past appointments too.
      new.service_name := old.service_name; new.price := old.price;
      if new.client_name is null or length(btrim(new.client_name)) not between 2 and 120
        or length(regexp_replace(coalesce(new.client_phone,''),'[^0-9]','','g')) not between 10 and 13 then
        raise sqlstate 'PT400' using message = 'Confira nome e telefone.';
      end if;
      if new.status in ('cancelled','no_show') then
        perform pg_catalog.pg_advisory_xact_lock(731949, 1);
      end if;
      return new;
    end if;
    if new.status in ('completed','cancelled','no_show') then
      raise sqlstate 'PT400' using message = 'Altere o status separadamente antes de reagendar.';
    end if;
  end if;
  new.client_name := btrim(new.client_name);
  phone_digits := regexp_replace(coalesce(new.client_phone, ''), '[^0-9]', '', 'g');
  if length(phone_digits) in (12,13) and left(phone_digits,2)='55' then
    phone_digits := substring(phone_digits from 3);
  end if;
  if new.client_name is null or length(new.client_name) not between 2 and 120
     or length(phone_digits) not between 10 and 11 or length(new.client_phone)>30
     or new.id is null or length(new.id) not between 1 and 80 then
    raise sqlstate 'PT400' using message = 'Confira nome e telefone do agendamento.';
  end if;
  if new.date is null or new.date !~ '^\d{4}-\d{2}-\d{2}$' or new.time is null then
    raise sqlstate 'PT400' using message = 'Data ou horário inválido.';
  end if;
  if new.time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise sqlstate 'PT400' using message = 'Data ou horário inválido.';
  end if;
  start_minute := split_part(new.time, ':', 1)::integer * 60 + split_part(new.time, ':', 2)::integer;
  if start_minute not between 9*60 and 19*60 then
    raise sqlstate 'PT400' using message = 'Escolha um horário entre 9h e 19h.';
  end if;
  begin
    if (not is_admin and (new.date::date <= local_today or new.date::date > local_today + 60)) or (is_admin and new.date::date < local_today) then
      raise sqlstate 'PT400' using message = 'Escolha uma data nos próximos 60 dias.';
    end if;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise sqlstate 'PT400' using message = 'Data inválida.';
  end;
  if extract(dow from new.date::date) = 0 then
    raise sqlstate 'PT400' using message = 'Domingo é folga. Escolha de segunda a sábado.';
  end if;
  select * into service from public.services where id = new.service_id;
  if not found then
    raise sqlstate 'PT400' using message = 'Serviço indisponível. Atualize a página.';
  end if;
  new.service_name := service.name;
  new.price := service.price;
  if TG_OP = 'INSERT' then
    new.created_at := clock_timestamp();
  else
    new.created_at := old.created_at;
    if new.service_id = old.service_id then
      new.service_name := old.service_name; new.price := old.price;
    end if;
  end if;
  if new.price < new.paid_amount then
    raise sqlstate 'PT400' using message = 'O novo valor é menor que o recebido. Registre o estorno necessário antes de trocar o serviço.';
  end if;
  duration := private.nails_duration_minutes(service.duration);
  if start_minute < lunch_end and start_minute + duration + buffer > lunch_start then
    raise sqlstate 'PT400' using message = 'Este horário coincide com o almoço (13h30 às 14h30). Escolha outro horário.';
  end if;

  -- Serialize the short insert transaction to avoid quota and booking races.
  perform pg_catalog.pg_advisory_xact_lock(731949, 1);
  if TG_OP = 'INSERT' and (request_role = 'anon' or (request_role = 'authenticated' and not is_admin)) then
    -- Verified on the hosted gateway: spoofed X-Forwarded-For is appended,
    -- while CF-Connecting-IP is the gateway's observed IP. Never use XFF[0].
    begin
      client_ip := nullif(headers->>'cf-connecting-ip','')::inet;
    exception when invalid_text_representation then
      raise sqlstate 'PT400' using message = 'Origem da requisição inválida.';
    end;
    if client_ip is null then
      raise sqlstate 'PT400' using message = 'Não foi possível validar a origem da requisição.';
    end if;
    delete from private.nails_booking_limits where recorded_at < clock_timestamp() - interval '24 hours';
    if (select count(*) from private.nails_booking_limits where ip=client_ip and recorded_at > clock_timestamp()-interval '15 minutes') >= 5
       or (select count(*) from private.nails_booking_limits where phone=phone_digits and recorded_at > clock_timestamp()-interval '1 hour') >= 3 then
      raise sqlstate 'PT429' using message = 'Muitos agendamentos em pouco tempo. Aguarde e tente novamente.';
    end if;
    insert into private.nails_booking_limits(ip,phone) values(client_ip,phone_digits);
  end if;

  if exists (
    select 1 from public.booking_slots s where s.date=new.date and s.booking_id <> new.id
      and start_minute < split_part(s.time,':',1)::integer*60 + split_part(s.time,':',2)::integer + s.duration_minutes + buffer
      and start_minute + duration + buffer > split_part(s.time,':',1)::integer*60 + split_part(s.time,':',2)::integer
  ) then
    raise sqlstate 'PT409' using message = 'Este horário acabou de ser ocupado. Escolha outro horário.';
  end if;
  if exists (select 1 from public.schedule_blocks b where b.date = new.date
    and start_minute < extract(epoch from b.end_time::time)/60
    and start_minute + duration > extract(epoch from b.start_time::time)/60) then
    raise sqlstate 'PT409' using message = 'Este período está bloqueado na agenda. Escolha outro horário.';
  end if;
  return new;
end;
$function$
;

COMMIT;
