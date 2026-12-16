-- Preserve historical data while removing public client access.

DO $$
DECLARE
  legacy_table text;
  existing_policy record;
BEGIN
  FOREACH legacy_table IN ARRAY ARRAY['usuarios', 'categorias', 'productos', 'movimientos_stock']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', legacy_table);
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC, anon, authenticated', legacy_table);
    FOR existing_policy IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = legacy_table
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', existing_policy.policyname, legacy_table);
    END LOOP;
  END LOOP;
END $$;
