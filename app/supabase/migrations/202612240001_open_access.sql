-- Mode ouvert : aucun login, aucun utilisateur. A coller dans SQL Editor apres la migration 202612190001.
-- ATTENTION : toute personne qui connait l'adresse du site peut lire ET modifier le planning.
-- La cle anon est publique par conception ; ces deux fonctions ne donnent acces qu'a ce planning.
begin;
create function public.plany_open_load() returns jsonb language sql stable security definer set search_path=public as $$
select jsonb_build_object('organization_id',organization_id,'revision',revision,'payload',payload)
from plany_planning_state order by updated_at limit 1$$;
create function public.plany_open_save(p_revision bigint,p_payload jsonb) returns bigint language plpgsql security definer set search_path=public as $$
declare st plany_planning_state;begin
select * into st from plany_planning_state order by updated_at limit 1 for update;
if st.organization_id is null then raise exception 'Planning non initialise : lancez import-initial-data.sql';end if;
if st.revision<>p_revision then raise exception 'Conflit : un autre utilisateur a modifie le planning. Rechargez puis reappliquez vos modifications.';end if;
if jsonb_typeof(p_payload->'data')<>'object' or jsonb_typeof(p_payload->'versions')<>'array' or jsonb_typeof(p_payload->'baseline')<>'object' then raise exception 'Structure de planning invalide';end if;
if (p_payload#>>'{data,settings,available}')::integer<0 or (p_payload#>>'{data,settings,absence}')::numeric not between 0 and 0.99 then raise exception 'Parametres effectif invalides';end if;
update plany_planning_state set payload=p_payload,revision=revision+1 where organization_id=st.organization_id;
insert into plany_audit_logs(organization_id,actor,action,before_revision,after_revision) values(st.organization_id,null,'plany_open_save',st.revision,st.revision+1);
return st.revision+1;end$$;
revoke all on function public.plany_open_load() from public;
revoke all on function public.plany_open_save(bigint,jsonb) from public;
grant execute on function public.plany_open_load() to anon,authenticated;
grant execute on function public.plany_open_save(bigint,jsonb) to anon,authenticated;
commit;
