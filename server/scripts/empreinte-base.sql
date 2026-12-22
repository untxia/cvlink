-- Empreinte de la base : même résultat en local (PGlite) et sur Supabase si les deux sont identiques.
select
  (select md5(string_agg(code || nom_fr || nom_en || coalesce(devise, '') || coalesce(langue, '') || ouvert, '|' order by code collate "C")) from public.pays) as pays,
  (select md5(string_agg(n.nspname || p.proname || md5(p.prosrc) || p.prosecdef || coalesce(p.proconfig::text, '')
     || has_function_privilege('anon', p.oid, 'execute') || has_function_privilege('authenticated', p.oid, 'execute'), '|' order by (n.nspname || p.proname) collate "C"))
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'prive' or (n.nspname = 'public' and p.proname in
     ('creer_organisation', 'accepter_invitation', 'distance_km', 'candidats_dans_zone', 'creer_lien_fiche', 'ouvrir_lien_fiche'))) as fonctions,
  (select md5(string_agg(table_name || column_name || data_type || is_nullable || coalesce(column_default, '')
     || has_column_privilege('authenticated', ('public.' || table_name)::regclass, column_name, 'select')
     || has_column_privilege('authenticated', ('public.' || table_name)::regclass, column_name, 'insert')
     || has_column_privilege('authenticated', ('public.' || table_name)::regclass, column_name, 'update')
     || has_column_privilege('anon', ('public.' || table_name)::regclass, column_name, 'select'), '|' order by (table_name || '.' || column_name) collate "C"))
     from information_schema.columns where table_schema = 'public') as colonnes,
  (select md5(string_agg(tablename || policyname || cmd || roles::text || coalesce(qual, '') || coalesce(with_check, ''), '|' order by (tablename || '.' || policyname) collate "C"))
     from pg_policies where schemaname in ('public', 'storage')) as regles,
  (select md5(string_agg(conrelid::regclass::text || pg_get_constraintdef(oid), '|' order by (conrelid::regclass::text || pg_get_constraintdef(oid)) collate "C"))
     from pg_constraint where connamespace = 'public'::regnamespace and contype <> 'n') as contraintes,
  (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not tgisinternal and c.relnamespace = 'public'::regnamespace) as declencheurs,
  (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity) as tables_sans_rls;
