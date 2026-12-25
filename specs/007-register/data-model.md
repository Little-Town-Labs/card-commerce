# Data model

shifts hold the device verifier, retailer, cashier, location, frozen unit prices and recipes, tax setting, cash float, optional simulator caps, last acknowledged sequence, close total, state and variance. register_units records allocated and remaining quantities. Availability subtracts outstanding allocations before offer capacity. Each atomic device ticket has a unique operation, shift and next sequence. Store tickets, remaining stock and close state together. Releasing a sold unit and posting its debit share one DB transaction. Unresolved card outcomes prevent close.
