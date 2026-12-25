SELECT set_config('card.retailer','10000000-0000-4000-8000-000000000001',true);
INSERT INTO packaging(parent_id,child_id,units)
 SELECT p.id,c.id,defs.units
 FROM (VALUES ('ARC-RFT-CS','ARC-RFT-BX',6),('ARC-RFT-BX','ARC-RFT-PK',36),('DRG-ASH-BX','DRG-ASH-PK',24)) AS defs(parent,child,units)
 JOIN catalog p ON p.retailer_id=current_retailer() AND p.code=defs.parent
 JOIN catalog c ON c.retailer_id=p.retailer_id AND c.code=defs.child;

DO $$
DECLARE product uuid; offer uuid;
BEGIN
 INSERT INTO products(name,kind,collection) VALUES('Weekend Starter Kit','bundle','Northstar') RETURNING id INTO product;
 INSERT INTO skus(product_id,variant,price_cents,art,created_at) VALUES(product,'Standard',3899,'Ocean',now()-interval '6 min 30 seconds') RETURNING id INTO offer;
 INSERT INTO sku_codes(sku_id,code,barcode) VALUES(offer,'NS-START',false);
 INSERT INTO components(offer_id,sku_id,quantity)
 SELECT offer,id,CASE WHEN code='ARC-RFT-PK' THEN 3 ELSE 1 END FROM catalog WHERE retailer_id=current_retailer() AND code IN ('ATL-SLV-MB','ATL-VLT-GR','ARC-RFT-PK');
 INSERT INTO products(name,kind,collection) VALUES('Astral Rift','bundle','Arcana') RETURNING id INTO product;
 INSERT INTO skus(product_id,variant,price_cents,art,created_at) VALUES(product,'Three-pack',1249,'Violet',now()-interval '8 min 30 seconds') RETURNING id INTO offer;
 INSERT INTO sku_codes(sku_id,code,barcode) VALUES(offer,'NS-RIFT-3',false);
 INSERT INTO components(offer_id,sku_id,quantity)
 SELECT offer,id,3 FROM catalog WHERE retailer_id=current_retailer() AND code='ARC-RFT-PK';
END $$;
