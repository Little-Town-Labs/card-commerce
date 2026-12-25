# Data model

products hold common metadata. skus hold unique IDs, variant names, SKU codes, barcodes, price_cents and physical or virtual classification. sku_codes indexes an uppercase lookup value in one namespace per retailer. Insert or change a complete set atomically. Zero opening stock is implicit. Never delete stock when editing metadata.
