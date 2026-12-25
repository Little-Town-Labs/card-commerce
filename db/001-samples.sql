-- Local demonstration fixtures only. This database is never a production installation.
INSERT INTO retailers(retailer_id,name,timezone) VALUES
('10000000-0000-4000-8000-000000000001','Northstar Cards','America/Chicago'),
('10000000-0000-4000-8000-000000000002','Lantern Games','America/Denver');
INSERT INTO locations(retailer_id,id,name) VALUES
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Main store'),
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','Warehouse'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003','Main store');
INSERT INTO members(retailer_id,identity_id,name,email,role) VALUES
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Alex Morgan','alex@example.test','owner'),
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','Jordan Lee','jordan@example.test','manager'),
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000003','Cam Reyes','cam@example.test','inventory'),
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000004','Riley Bell','riley@example.test','cashier'),
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000005','Taylor Day','taylor@example.test','fulfillment'),
('10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000006','Sage West','sage@example.test','owner');
