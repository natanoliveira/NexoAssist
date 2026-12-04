CREATE SCHEMA IF NOT EXISTS tickets;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
-- unaccent() não é IMMUTABLE, então não pode ir direto numa coluna gerada.
CREATE OR REPLACE FUNCTION tickets.immutable_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;
