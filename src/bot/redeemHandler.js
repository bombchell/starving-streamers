import { readFileSync } from 'node:fs';
import {
  computePresetVoucher,
  computeRegiftEligibility,
  DEFAULT_FEE_RATE,
  DEFAULT_REGIFT_AFTER_MONTHS,
} from '../fulfillment/voucherMath.js';
import { resolveDeliveryEmail } from '../oauth/deliveryEmail.js';

export function loadPresetsConfig(
  configUrl = new URL('../../config/presets.json', import.meta.url)
) {
  const raw = readFileSync(configUrl, 'utf8');
  return JSON.parse(raw);
}

/**
 * Creates a chatbot redemption handler with idempotency, deduct-from-gift
 * preset math, OAuth/override email resolution, and regift tracking.
 */
export function createRedeemHandler({
  presetsConfig = loadPresetsConfig(),
  store = new Map(),
  now = () => Date.now(),
} = {}) {
  const feeRate = presetsConfig.platformFeeRate ?? DEFAULT_FEE_RATE;
  const regiftAfterMonths =
    presetsConfig.regiftAfterMonths ?? DEFAULT_REGIFT_AFTER_MONTHS;
  const feeMode = presetsConfig.feeMode ?? 'deduct_from_gift';

  function handleRedeem({
    idempotencyKey,
    presetId,
    oauthEmail,
    overrideEmail,
    viewerId = null,
    streamerId = null,
    issuedAtMs,
  }) {
    if (
      typeof idempotencyKey !== 'string' ||
      idempotencyKey.trim().length === 0
    ) {
      throw new TypeError('idempotencyKey must be a non-empty string');
    }

    const key = idempotencyKey.trim();
    if (store.has(key)) {
      return {
        deduplicated: true,
        voucher: store.get(key),
      };
    }

    const preset = presetsConfig.presets?.[presetId];
    if (!preset) {
      throw new Error(`Unknown preset: "${presetId}"`);
    }

    const amounts = computePresetVoucher(preset, feeRate);
    const delivery = resolveDeliveryEmail({ oauthEmail, overrideEmail });
    const issuedTimestamp = issuedAtMs ?? now();
    const regift = computeRegiftEligibility(
      issuedTimestamp,
      issuedTimestamp,
      regiftAfterMonths
    );

    const voucher = {
      idempotencyKey: key,
      presetId,
      viewerId,
      streamerId,
      status: 'issued',
      feeMode,
      grossCents: amounts.grossCents,
      feeCents: amounts.feeCents,
      voucherCents: amounts.voucherCents,
      feeRate: amounts.feeRate,
      deliveryEmail: delivery.email,
      deliveryEmailSource: delivery.source,
      overriddenEmail: delivery.overridden,
      issuedAtMs: issuedTimestamp,
      claimedAtMs: null,
      regiftAfterMonths,
      regiftEligibleAtMs: regift.eligibleAtMs,
      regiftedAtMs: null,
      regiftedToStreamerId: null,
    };

    store.set(key, voucher);

    return {
      deduplicated: false,
      voucher,
    };
  }

  function checkRegiftEligibility(idempotencyKey, currentNowMs = now()) {
    const voucher = store.get(idempotencyKey);
    if (!voucher) {
      throw new Error(`Voucher not found: "${idempotencyKey}"`);
    }
    if (voucher.status === 'claimed' || voucher.claimedAtMs !== null) {
      return { eligible: false, reason: 'already_claimed', voucher };
    }
    if (voucher.status === 'regifted') {
      return { eligible: false, reason: 'already_regifted', voucher };
    }

    const eligibility = computeRegiftEligibility(
      voucher.issuedAtMs,
      currentNowMs,
      voucher.regiftAfterMonths
    );

    return {
      ...eligibility,
      voucher,
    };
  }

  function markClaimed(idempotencyKey, claimedAtMs = now()) {
    const voucher = store.get(idempotencyKey);
    if (!voucher) {
      throw new Error(`Voucher not found: "${idempotencyKey}"`);
    }
    voucher.status = 'claimed';
    voucher.claimedAtMs = claimedAtMs;
    return voucher;
  }

  function regiftUnclaimedVoucher(
    idempotencyKey,
    newStreamerId,
    currentNowMs = now()
  ) {
    const check = checkRegiftEligibility(idempotencyKey, currentNowMs);
    if (!check.eligible) {
      throw new Error(
        `Voucher "${idempotencyKey}" is not eligible for regifting`
      );
    }
    const voucher = check.voucher;
    voucher.status = 'regifted';
    voucher.regiftedAtMs = currentNowMs;
    voucher.regiftedToStreamerId = newStreamerId ?? null;
    return voucher;
  }

  return {
    handleRedeem,
    checkRegiftEligibility,
    markClaimed,
    regiftUnclaimedVoucher,
  };
}
