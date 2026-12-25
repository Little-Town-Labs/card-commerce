ALTER TABLE card_reference.items ADD COLUMN "imageUrl" text
 CHECK ("imageUrl" IS NULL OR "imageUrl" = 'https://tcgplayer-cdn.tcgplayer.com/product/' || p::text || '_200w.jpg');
ALTER TABLE card_reference.publication ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version IN (1,2));
