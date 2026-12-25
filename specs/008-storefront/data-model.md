# Data model

shops keeps one retailer, unique slug, enabled status, name, theme, introduction, actor, shipping amount and location. shop_items relates selected SKUs to this retailer. Each guest order has a distinct access verifier scoped to retailer and order. Store no raw access value in operations or logs. An order and its confirmation link to the channel, buyer alias and fulfillment method. Use fictional shipping options with no personal information.
