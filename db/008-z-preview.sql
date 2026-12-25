-- Synthetic preview only. No network service is configured.
SELECT set_config('card.retailer','10000000-0000-4000-8000-000000000001',true);
WITH actor AS (
 INSERT INTO members(name,email,role,status,service_actor)
 VALUES('Web store','web-'||gen_random_uuid()||'@system.invalid','fulfillment','disabled',true)
 RETURNING id
)
INSERT INTO shops(slug,name,theme,headline,location_id,actor_id,shipping_cents,enabled,version)
 SELECT 'northstar','Northstar Cards','violet','Build your next deck.',
 '20000000-0000-4000-8000-000000000001',id,595,true,1 FROM actor;

INSERT INTO shop_items(sku_id) SELECT id FROM catalog
 WHERE retailer_id=current_retailer() AND kind<>'case' AND code IN
 ('ARC-RFT-BX','DRG-ASH-PK','ATL-SLV-MB','WLD-GRV-DK','ARC-SOL-CE','ATL-VLT-GR','NS-START','ARC-RFT-PK','NS-RIFT-3')
 ON CONFLICT DO NOTHING;
