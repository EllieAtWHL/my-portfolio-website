-- WEB-385: the WSL row was stored as "Womens Super League", without the
-- apostrophe the other competitions have ("Women's FA Cup", "Women's League
-- Cup"). The photo-gallery folder mappings key on this name
-- (src/lib/photo-gallery-folder.ts and scripts/publish-match-photos.js) and
-- change to match in the same commit.
UPDATE "public"."competitions"
SET "name" = 'Women''s Super League'
WHERE "id" = '8d1ae4a5-d398-40c3-824d-d85c8e182fe8'
  AND "name" = 'Womens Super League';
