-- Template. Enable pg_cron / pg_net and add these Vault secrets first:
-- myc_qos_function_url and myc_qos_cron_secret. No secrets in source control.
-- 05:00 UTC = 06:00 Africa/Tunis. Modify to match the desired time.
select cron.schedule('myc-qos-j-1','0 5 * * *', $$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='myc_qos_function_url'),
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='myc_qos_cron_secret')),
  body := '{}'::jsonb
 );
$$);
