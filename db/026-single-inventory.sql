-- Private raw singles use the existing SKU ledger. Existing sealed links stay unchanged.
ALTER TABLE products DROP CONSTRAINT products_kind_check,
  ADD CONSTRAINT products_kind_check CHECK (kind IN ('pack','box','case','deck','sleeves','accessory','bundle','single'));
ALTER TABLE card_links
  ADD COLUMN language text,
  ADD COLUMN condition text,
  ADD COLUMN card_number text,
  ADD CONSTRAINT single_attributes CHECK (
    (language IS NULL AND condition IS NULL AND card_number IS NULL) OR
    (language IS NOT NULL AND condition IS NOT NULL
     AND language IN ('EN','JA','FR','ZH-CN','ZH-TW','KO','TH','ID')
     AND condition IN ('NM','LP','MP','HP','DMG'))
  );
CREATE UNIQUE INDEX single_identity ON card_links(retailer_id,g,p,finish,language,condition)
  WHERE language IS NOT NULL;
