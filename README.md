# Starving Streamers

Starving Streamers is a platform built to support streamers with privacy-first meal gifting. Viewers can send food-delivery vouchers via chatbot commands without exposing a streamer's personal information.

## Gift Presets & 4% Fee Deduction

The 4% platform fee (`platformFeeRate: 0.04`, `feeMode: "deduct_from_gift"`) is deducted directly from the preset gift price:

- **Breakfast (`breakfast`)**: `$25 -> $1 fee, $24 voucher`
- **Lunch for 2 (`lunch_2`)**: `$50 -> $2 fee, $48 voucher`
- **Dinner for 4 (`dinner_4`)**: `$100 -> $4 fee, $96 voucher`
- **Party Pack (`party_pack`)**: `$360 -> $14.40 fee, $345.60 voucher`

Configuration lives in `config/presets.json`, and cent-level calculations (`feeCents = Math.round(grossCents * feeRate)`, `voucherCents = grossCents - feeCents`) are implemented in `src/fulfillment/voucherMath.js`.

## OAuth Email Confirmation

During onboarding, streamers confirm their account email via OAuth (`src/oauth/deliveryEmail.js`). By default, vouchers are delivered to the verified OAuth email, with an optional override if the streamer uses a different email address for their food-delivery app.

## Chatbot Redemption

The chatbot redemption handler (`src/bot/redeemHandler.js`) processes viewer gift redemptions with:

- **Idempotency / deduplication** keyed by `idempotencyKey` so duplicate webhook/chat events do not issue multiple vouchers.
- **Preset math** deducting the 4% platform fee from the gross gift amount.
- **Delivery email resolution** selecting the food-delivery override email when provided, or falling back to the OAuth email.
- **Lifecycle tracking** issuing vouchers with `status: "issued"` and recording regift eligibility metadata.

## Unclaimed Voucher Regifting

Unclaimed vouchers become eligible for regifting after `X` months (default `6` months, configured via `regiftAfterMonths` in `config/presets.json`). Eligibility is evaluated by `computeRegiftEligibility(issuedAtMs, nowMs, regiftAfterMonths)` in `src/fulfillment/voucherMath.js` and enforced in `src/bot/redeemHandler.js`.

## Project Structure

- `config/` — Environment templates and `presets.json`
- `src/bot/` — Chatbot redemption handler (`redeemHandler.js`)
- `src/fulfillment/` — Voucher fee math and regift eligibility (`voucherMath.js`)
- `src/oauth/` — OAuth & food-delivery email resolution (`deliveryEmail.js`)
- `tests/` — Automated tests (`voucherFlow.test.mjs`)

## Running Tests

```bash
node --test tests/voucherFlow.test.mjs
```

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
