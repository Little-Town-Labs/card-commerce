SELECT set_config('card.retailer','10000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE
 item record;
 product uuid;
 variant_id uuid;
BEGIN
 FOR item IN SELECT * FROM (VALUES
 (1,'Astral Rift','Arcana','box','Booster display','ARC-RFT-BX',11999,'Violet'),
 (2,'Ashen Skies','Dragonfall','pack','First edition','DRG-ASH-PK',499,'Ember'),
 (3,'Matte Sleeves','Atlas','sleeves','Midnight blue','ATL-SLV-MB',1199,'Ocean'),
 (4,'Emerald Grove','Wildbound','deck','Starter deck','WLD-GRV-DK',2499,'Forest'),
 (5,'Solar Eclipse','Arcana','box','Collector edition','ARC-SOL-CE',18999,'Solar'),
 (6,'Vault Deck Box','Atlas','accessory','Graphite','ATL-VLT-GR',1699,'Obsidian'),
 (7,'Astral Rift','Arcana','pack','Standard','ARC-RFT-PK',449,'Violet'),
 (8,'Frost Harbor','Wildbound','box','Booster display','WLD-FRH-BX',13499,'Arctic'),
 (9,'Ashen Skies','Dragonfall','box','First edition','DRG-ASH-BX',9999,'Ember'),
 (10,'Astral Rift','Arcana','case','Sealed case','ARC-RFT-CS',67500,'Violet'),
 (11,'Tidal Reign','Arcana','deck','Starter deck','ARC-TDL-ST',1999,'Ocean'),
 (12,'Verdant Peaks','Wildbound','pack','Standard','WLD-VPK-PK',599,'Forest'),
 (13,'Dawn Parade','Arcana','pack','Holo edition','ARC-DWN-HP',849,'Rose'),
 (14,'Matte Sleeves','Atlas','sleeves','Cherry red','ATL-SLV-CR',1199,'Ember'),
 (15,'Vault Deck Box','Atlas','accessory','Ivory','ATL-VLT-IV',1699,'Arctic')
 ) AS samples(n,title,series,kind,variant,code,price,art) LOOP
 SELECT id INTO product FROM products WHERE retailer_id=current_retailer() AND name=item.title AND kind=item.kind;
 IF product IS NULL THEN
   INSERT INTO products(name,collection,kind) VALUES(item.title,item.series,item.kind) RETURNING id INTO product;
 END IF;
 INSERT INTO skus(product_id,variant,art,price_cents,created_at)
 VALUES(product,item.variant,item.art,item.price,now()-item.n*interval '1 minute') RETURNING id INTO variant_id;
 INSERT INTO sku_codes(sku_id,code,barcode) VALUES(variant_id,item.code,false),(variant_id,'0019000000'||lpad(item.n::text,2,'0'),true);
 END LOOP;
END $$;
