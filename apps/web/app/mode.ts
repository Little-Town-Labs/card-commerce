// Build-time label only. The service independently enforces the target.
export const privatePreview = process.env.NEXT_PUBLIC_CARD_MODE === 'preview';
export const emailLogin = process.env.NEXT_PUBLIC_CARD_LOGIN === 'email';
