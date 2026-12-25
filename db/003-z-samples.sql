SELECT set_config('card.retailer','10000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE item record;
 op uuid;
 actor uuid;
BEGIN
 SELECT id INTO actor FROM members WHERE retailer_id=current_retailer() AND role='owner';
 FOR item IN SELECT c.id,c.code,c.name,c.variant,s.units,s.n FROM (VALUES
  (1,'ARC-RFT-BX',24),(2,'DRG-ASH-PK',142),(3,'ATL-SLV-MB',4),(4,'WLD-GRV-DK',0),(5,'ARC-SOL-CE',12),
  (6,'ATL-VLT-GR',3),(7,'ARC-RFT-PK',85),(8,'WLD-FRH-BX',10),(9,'DRG-ASH-BX',0),(10,'ARC-RFT-CS',6),
  (11,'ARC-TDL-ST',19),(12,'WLD-VPK-PK',108),(13,'ARC-DWN-HP',54),(14,'ATL-SLV-CR',29),(15,'ATL-VLT-IV',5)
 ) s(n,sku,units) JOIN catalog c ON c.code=s.sku WHERE c.retailer_id=current_retailer() AND s.units>0 ORDER BY s.n DESC LOOP
  op=gen_random_uuid();
  INSERT INTO operations(id,member_id,request,result) VALUES(op,actor,'{"action":"sample"}','{}');
  INSERT INTO movements(operation_id,member_id,location_id,sku_id,code,name,action,delta,reason,created_at)
  VALUES(op,actor,'20000000-0000-4000-8000-000000000001',item.id,item.code,item.name||' · '||item.variant,
   'receive',item.units,'Opening inventory',now()-item.n*interval '1 hour');
 END LOOP;
END $$;
