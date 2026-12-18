// Referral reward: when a referred friend's first order of at least REF_MIN is delivered, both get REF_POINTS points (1 point = PKR 1)
export const REF_POINTS = Number(process.env.REFERRAL_POINTS) || 100;
export const REF_MIN = Number(process.env.REFERRAL_MIN_ORDER) || 1000;

// Return policy: customers can request a return or exchange this many days after delivery
export const RETURN_DAYS = Number(process.env.RETURN_DAYS) || 7;
// Working days we need to send a refund once the returned parcel is received
export const REFUND_DAYS = Number(process.env.REFUND_DAYS) || 7;
