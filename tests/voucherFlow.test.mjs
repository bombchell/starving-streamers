import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateVoucherAmounts,
  computePresetVoucher,
  computeRegiftEligibility,
} from '../src/fulfillment/voucherMath.js';
import { resolveDeliveryEmail } from '../src/oauth/deliveryEmail.js';
import {
  createRedeemHandler,
  loadPresetsConfig,
} from '../src/bot/redeemHandler.js';

const presetsConfig = loadPresetsConfig();

test('presets config has deduct_from_gift mode, 4% fee, 6-month regift, and 4 presets', () => {
  assert.equal(presetsConfig.platformFeeRate, 0.04);
  assert.equal(presetsConfig.feeMode, 'deduct_from_gift');
  assert.equal(presetsConfig.regiftAfterMonths, 6);

  const expected = {
    breakfast: { grossCents: 2500, feeCents: 100, voucherCents: 2400 },
    lunch_2: { grossCents: 5000, feeCents: 200, voucherCents: 4800 },
    dinner_4: { grossCents: 10000, feeCents: 400, voucherCents: 9600 },
    party_pack: { grossCents: 36000, feeCents: 1440, voucherCents: 34560 },
  };

  for (const [presetId, nums] of Object.entries(expected)) {
    const preset = presetsConfig.presets[presetId];
    assert.ok(preset, `Missing preset ${presetId}`);
    const computed = computePresetVoucher(preset, presetsConfig.platformFeeRate);
    assert.equal(computed.grossCents, nums.grossCents);
    assert.equal(computed.feeCents, nums.feeCents);
    assert.equal(computed.voucherCents, nums.voucherCents);
    assert.equal(computed.feeCents + computed.voucherCents, computed.grossCents);
  }
});

test('calculateVoucherAmounts deducts 4% fee from gross cents', () => {
  assert.deepEqual(calculateVoucherAmounts(2500, 0.04), {
    grossCents: 2500,
    feeRate: 0.04,
    feeCents: 100,
    voucherCents: 2400,
  });
  assert.deepEqual(calculateVoucherAmounts(36000, 0.04), {
    grossCents: 36000,
    feeRate: 0.04,
    feeCents: 1440,
    voucherCents: 34560,
  });
});

test('resolveDeliveryEmail uses OAuth email by default and supports override email', () => {
  const oauthOnly = resolveDeliveryEmail({
    oauthEmail: 'Streamer@Example.com ',
  });
  assert.equal(oauthOnly.email, 'streamer@example.com');
  assert.equal(oauthOnly.source, 'oauth');
  assert.equal(oauthOnly.overridden, false);

  const withOverride = resolveDeliveryEmail({
    oauthEmail: 'streamer@example.com',
    overrideEmail: 'Delivery.App@Example.com',
  });
  assert.equal(withOverride.email, 'delivery.app@example.com');
  assert.equal(withOverride.source, 'override');
  assert.equal(withOverride.overridden, true);
  assert.equal(withOverride.oauthEmail, 'streamer@example.com');
});

test('redeemHandler enforces idempotency and issues voucher with resolved email', () => {
  const issuedAtMs = Date.UTC(2025, 0, 15, 12, 0, 0);
  const handler = createRedeemHandler({
    presetsConfig,
    now: () => issuedAtMs,
  });

  const first = handler.handleRedeem({
    idempotencyKey: 'redeem-evt-001',
    presetId: 'party_pack',
    oauthEmail: 'streamer@twitch.example',
    overrideEmail: 'foodapp@example.com',
    viewerId: 'viewer-42',
    streamerId: 'streamer-7',
  });

  assert.equal(first.deduplicated, false);
  assert.equal(first.voucher.status, 'issued');
  assert.equal(first.voucher.grossCents, 36000);
  assert.equal(first.voucher.feeCents, 1440);
  assert.equal(first.voucher.voucherCents, 34560);
  assert.equal(first.voucher.deliveryEmail, 'foodapp@example.com');
  assert.equal(first.voucher.deliveryEmailSource, 'override');

  const duplicate = handler.handleRedeem({
    idempotencyKey: 'redeem-evt-001',
    presetId: 'party_pack',
    oauthEmail: 'streamer@twitch.example',
    overrideEmail: 'foodapp@example.com',
  });

  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.voucher, first.voucher);
});

test('computeRegiftEligibility and regiftUnclaimedVoucher enforce 6-month regift window', () => {
  const issuedAtMs = Date.UTC(2025, 0, 1, 0, 0, 0);
  const fiveMonthsLaterMs = Date.UTC(2025, 5, 1, 0, 0, 0);
  const sixMonthsLaterMs = Date.UTC(2025, 6, 1, 0, 0, 0);

  const before = computeRegiftEligibility(issuedAtMs, fiveMonthsLaterMs, 6);
  assert.equal(before.eligible, false);
  assert.ok(before.remainingMs > 0);

  const after = computeRegiftEligibility(issuedAtMs, sixMonthsLaterMs, 6);
  assert.equal(after.eligible, true);
  assert.equal(after.remainingMs, 0);

  const handler = createRedeemHandler({
    presetsConfig,
    now: () => issuedAtMs,
  });

  handler.handleRedeem({
    idempotencyKey: 'unclaimed-1',
    presetId: 'breakfast',
    oauthEmail: 'a@example.com',
    streamerId: 'streamer-1',
  });

  assert.equal(
    handler.checkRegiftEligibility('unclaimed-1', fiveMonthsLaterMs).eligible,
    false
  );
  assert.equal(
    handler.checkRegiftEligibility('unclaimed-1', sixMonthsLaterMs).eligible,
    true
  );

  const regifted = handler.regiftUnclaimedVoucher(
    'unclaimed-1',
    'streamer-2',
    sixMonthsLaterMs
  );
  assert.equal(regifted.status, 'regifted');
  assert.equal(regifted.regiftedToStreamerId, 'streamer-2');

  handler.handleRedeem({
    idempotencyKey: 'claimed-1',
    presetId: 'lunch_2',
    oauthEmail: 'b@example.com',
    streamerId: 'streamer-3',
  });
  handler.markClaimed('claimed-1', fiveMonthsLaterMs);
  const claimedCheck = handler.checkRegiftEligibility('claimed-1', sixMonthsLaterMs);
  assert.equal(claimedCheck.eligible, false);
  assert.equal(claimedCheck.reason, 'already_claimed');
});
