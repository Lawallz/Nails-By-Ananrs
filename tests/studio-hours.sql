-- Synthetic fixtures, always rolled back. Needs migration 007.
DO $test$
DECLARE d text; sunday text; t text;
BEGIN
 BEGIN
  INSERT INTO private.admin_users(user_id) VALUES('__h_admin');
  INSERT INTO public.services(id,name,price,duration,image) VALUES('__h_1h','Teste',100,'60 min',''),('__h_2h','Teste',100,'2h','');
  SELECT day::date::text INTO d FROM generate_series(current_date+2,current_date+50,interval '1 day') day
   WHERE extract(dow from day)<>0 AND NOT EXISTS(SELECT 1 FROM public.booking_slots WHERE date=day::date::text)
   AND NOT EXISTS(SELECT 1 FROM public.schedule_blocks WHERE date=day::date::text) LIMIT 1;
  SELECT day::date::text INTO sunday FROM generate_series(current_date+2,current_date+9,interval '1 day') day WHERE extract(dow from day)=0 LIMIT 1;
  PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"__h_admin"}',true);
  FOREACH t IN ARRAY ARRAY['08:59','19:01','20:00','07:00','12:30','13:00','13:30','14:29'] LOOP
   BEGIN
    INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone) VALUES('__h_bad','__h_1h','',0,d,t,'Teste','11999999999');
    RAISE EXCEPTION 'Accepted %', t;
   EXCEPTION WHEN SQLSTATE 'PT400' THEN NULL; END;
  END LOOP;
  BEGIN
   INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone) VALUES('__h_sun','__h_1h','',0,sunday,'10:00','Teste','11999999999');
   RAISE EXCEPTION 'Sunday accepted';
  EXCEPTION WHEN SQLSTATE 'PT400' THEN NULL; END;
  -- A signed-in customer: the account is taken from the session, even if another is supplied.
  PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"__h_ana"}',true);
  PERFORM set_config('request.headers','{"cf-connecting-ip":"198.51.100.21"}',true);
  INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone,user_id) VALUES('__h_a','__h_2h','',0,d,'14:30','Teste','11999999991','__h_victim');
  IF (SELECT user_id FROM public.bookings WHERE id='__h_a') <> '__h_ana' THEN RAISE EXCEPTION 'Account spoofed'; END IF;
  -- Ends 16:30, so 16:45 is refused and 17:00 is accepted.
  BEGIN
   INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone) VALUES('__h_b','__h_1h','',0,d,'16:45','Teste','11999999992');
   RAISE EXCEPTION 'Interval ignored';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
  INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone,user_id) VALUES('__h_c','__h_1h','',0,d,'17:00','Teste','11999999993','__h_ana');
  IF (SELECT user_id FROM public.bookings WHERE id='__h_c') IS NOT NULL THEN RAISE EXCEPTION 'Anonymous account accepted'; END IF;
  -- The next start respects the minutes of a broken hour.
  INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone) VALUES('__h_d','__h_1h','',0,d,'18:30','Teste','11999999994');
  -- Admin: keeps the account on update, carries over a known one, refuses an unknown one.
  PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"__h_admin"}',true);
  UPDATE public.bookings SET status='confirmed', user_id='__h_other' WHERE id='__h_a';
  IF (SELECT user_id||status FROM public.bookings WHERE id='__h_a') <> '__h_anaconfirmed' THEN RAISE EXCEPTION 'Account changed'; END IF;
  INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone,user_id) VALUES('__h_e','__h_1h','',0,d,'12:00','Teste','11999999991','__h_ana');
  BEGIN
   INSERT INTO public.bookings(id,service_id,service_name,price,date,time,client_name,client_phone,user_id) VALUES('__h_f','__h_1h','',0,d,'09:00','Teste','11999999991','__h_nobody');
   RAISE EXCEPTION 'Unknown account accepted';
  EXCEPTION WHEN SQLSTATE 'PT400' THEN NULL; END;
  RAISE EXCEPTION USING ERRCODE='Z0001';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
SELECT 'studio hours: ok' AS result;
