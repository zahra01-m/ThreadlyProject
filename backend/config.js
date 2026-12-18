// Referral reward: when a referred friend's first order of at least REF_MIN is delivered, both get REF_POINTS points (1 point = PKR 1)
export const REF_POINTS = Number(process.env.REFERRAL_POINTS) || 100;
export const REF_MIN = Number(process.env.REFERRAL_MIN_ORDER) || 1000;
