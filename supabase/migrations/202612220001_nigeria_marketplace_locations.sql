-- Add structured Nigerian state fields for local-first marketplace discovery.
-- Existing city/location and listing/vendor data remain intact.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS state text;

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS state text;

-- Preserve the current Calabar launch location for existing accounts/listings.
UPDATE public.profiles
SET state = 'Cross River'
WHERE state IS NULL
  AND (
    COALESCE(location, '') ILIKE '%cross river%'
    OR COALESCE(city, '') ILIKE '%calabar%'
    OR COALESCE(city, '') ILIKE '%cross river%'
  );

UPDATE public.listings AS l
SET state = 'Cross River'
FROM public.vendors AS v
WHERE l.vendor_id = v.id
  AND l.state IS NULL
  AND (
    COALESCE(l.area, '') ILIKE '%calabar%'
    OR COALESCE(v.area, '') ILIKE '%calabar%'
    OR COALESCE(v.address, '') ILIKE '%calabar%'
    OR COALESCE(v.address, '') ILIKE '%cross river%'
  );

-- Reclassify clearly identifiable animal listings from the retired generic category.
UPDATE public.listings
SET category = 'Pets & Livestock'
WHERE lower(category) = 'product'
  AND (
    lower(title || ' ' || COALESCE(description, '')) ~
    '(pet|puppy|dog|cat|kitten|rabbit|bird|parrot|chicken|poultry|turkey|duck|goat|sheep|cow|cattle|livestock)'
  );

CREATE INDEX IF NOT EXISTS listings_state_area_created_at_idx
  ON public.listings (state, area, created_at DESC);

COMMENT ON COLUMN public.profiles.state IS 'Nigerian state or FCT selected by the member.';
COMMENT ON COLUMN public.listings.state IS 'Nigerian state or FCT where this listing is offered.';

NOTIFY pgrst, 'reload schema';
