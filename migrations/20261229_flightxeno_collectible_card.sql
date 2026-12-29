-- The existing RLS policies and composite claim key remain authoritative.
-- Legacy already-opened claims retain their original stamp (NULL card_index).
ALTER TABLE public.oht_passport_claims
 ADD COLUMN IF NOT EXISTS card_index smallint CHECK(card_index BETWEEN 0 AND 29);
COMMENT ON COLUMN public.oht_passport_claims.card_index IS 'Immutable FlightXeno collection index (0-29), assigned by server on a newly earned claim. NULL denotes a pre-collection claim.';
CREATE OR REPLACE FUNCTION oht_member_private.flightxeno_assign_card()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
 draw double precision;
BEGIN
 -- The original insert policy still requires the caller to own an attended reservation.
 IF (SELECT auth.uid()) IS NOT NULL AND NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
  RAISE EXCEPTION 'Cannot claim another member''s reward' USING ERRCODE = '42501';
 END IF;
 -- Serialize claims for the same member so first-collectible status cannot race.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.user_id::text, 20261229));
 IF NOT EXISTS (SELECT 1 FROM public.oht_passport_claims c WHERE c.user_id=NEW.user_id AND c.card_index IS NOT NULL) THEN
  NEW.card_index := 0;
 ELSE
  -- Provisional, free-reward-only rarity distribution: 85% normal, 13% rare, 2% legendary.
  draw := pg_catalog.random();
  IF draw < 0.85 THEN NEW.card_index := 1 + pg_catalog.floor(pg_catalog.random()*20)::integer;
  ELSIF draw < 0.98 THEN NEW.card_index := 21 + pg_catalog.floor(pg_catalog.random()*5)::integer;
  ELSE NEW.card_index := 26 + pg_catalog.floor(pg_catalog.random()*4)::integer;
  END IF;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION oht_member_private.flightxeno_assign_card() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER flightxeno_assign_card_before_insert
BEFORE INSERT ON public.oht_passport_claims FOR EACH ROW
EXECUTE FUNCTION oht_member_private.flightxeno_assign_card();
