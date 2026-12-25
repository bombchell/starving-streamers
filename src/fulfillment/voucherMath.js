export const DEFAULT_FEE_RATE = 0.04;
export const DEFAULT_REGIFT_AFTER_MONTHS = 6;

/**
 * Computes fee and voucher amounts in cents using deduct-from-gift mode.
 * Viewer pays `grossCents`; platform fee is deducted before issuing `voucherCents`.
 */
export function calculateVoucherAmounts(grossCents, feeRate = DEFAULT_FEE_RATE) {
  if (!Number.isInteger(grossCents) || grossCents < 0) {
    throw new RangeError('grossCents must be a non-negative integer');
  }
  if (!Number.isFinite(feeRate) || feeRate < 0 || feeRate > 1) {
    throw new RangeError('feeRate must be a finite number between 0 and 1');
  }

  const feeCents = Math.round(grossCents * feeRate);
  const voucherCents = grossCents - feeCents;

  return {
    grossCents,
    feeRate,
    feeCents,
    voucherCents,
  };
}

/**
 * Computes voucher amounts for a preset entry.
 */
export function computePresetVoucher(preset, feeRate = DEFAULT_FEE_RATE) {
  if (!preset || typeof preset !== 'object') {
    throw new TypeError('preset must be an object');
  }
  const grossCents = Number.isInteger(preset.grossCents)
    ? preset.grossCents
    : Math.round(Number(preset.gross) * 100);

  return calculateVoucherAmounts(grossCents, feeRate);
}

/**
 * Determines whether an unclaimed voucher is eligible for regifting after `regiftAfterMonths`.
 */
export function computeRegiftEligibility(
  issuedAtMs,
  nowMs = Date.now(),
  regiftAfterMonths = DEFAULT_REGIFT_AFTER_MONTHS
) {
  if (!Number.isFinite(issuedAtMs)) {
    throw new TypeError('issuedAtMs must be a finite timestamp in milliseconds');
  }
  if (!Number.isFinite(nowMs)) {
    throw new TypeError('nowMs must be a finite timestamp in milliseconds');
  }
  if (!Number.isInteger(regiftAfterMonths) || regiftAfterMonths < 1) {
    throw new RangeError('regiftAfterMonths must be a positive integer');
  }

  const eligibleDate = new Date(issuedAtMs);
  eligibleDate.setUTCMonth(eligibleDate.getUTCMonth() + regiftAfterMonths);
  const eligibleAtMs = eligibleDate.getTime();
  const eligible = nowMs >= eligibleAtMs;
  const remainingMs = Math.max(0, eligibleAtMs - nowMs);

  return {
    eligible,
    issuedAtMs,
    nowMs,
    regiftAfterMonths,
    eligibleAtMs,
    remainingMs,
  };
}
