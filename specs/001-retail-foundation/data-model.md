# Data model

retailers (UUID, name, IANA time zone, USD), locations (UUID, name), members (user UUID, name, normalized email, role and invited, active or disabled state), sessions (digest, subject, chosen retailer, expiry), activity (actor, action, subject and timestamp). Only bootstrap or explicitly addressed local invitation flows establish an identity. Tenant-owned identities use retailer_id in every foreign key. Active owner cannot be removed. Invitations transition once to active. Credentials never appear in activity.
