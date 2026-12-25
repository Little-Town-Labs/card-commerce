# Data model

movements are append-only physical deltas by retailer, location, SKU, operation, actor, reason and time. balances project the journal. operations hold immutable replay identity, normalized input and result. holds reference a location and member, with reserved component lines. Released, consumed and expired holds cease to reduce availability. Available equals physical minus open unexpired demand. Recovery compares every balance and journal total including missing keys.
