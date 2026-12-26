-- One shared quote per UTC day and printing. No inventory, cost or artwork.
CREATE TABLE card_reference.daily_prices (
 day date NOT NULL,
 g integer NOT NULL,
 p integer NOT NULL,
 finish text NOT NULL,
 cents integer NOT NULL CHECK (cents > 0),
 PRIMARY KEY(day,g,p,finish)
);
CREATE INDEX printing_history ON card_reference.daily_prices(g,p,finish,day) INCLUDE(cents);
GRANT SELECT,INSERT,DELETE ON card_reference.daily_prices TO card_app;

INSERT INTO card_reference.daily_prices
SELECT (stamp AT TIME ZONE 'UTC')::date,g,p,finish,cents
FROM card_reference.publication CROSS JOIN card_reference.items
WHERE kind='printing' AND cents>0
AND (stamp AT TIME ZONE 'UTC')::date BETWEEN (now() AT TIME ZONE 'UTC')::date-89 AND (now() AT TIME ZONE 'UTC')::date;
