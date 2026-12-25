const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates and normalizes an email address.
 */
export function normalizeEmail(email) {
  if (typeof email !== 'string') {
    throw new TypeError('Email must be a string');
  }
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalized)) {
    throw new Error(`Invalid email address: "${email}"`);
  }
  return normalized;
}

/**
 * Resolves the food-delivery email address for voucher fulfillment.
 * Prefers an explicit food-delivery app override email when provided;
 * otherwise falls back to the verified OAuth account email.
 */
export function resolveDeliveryEmail({
  oauthEmail,
  overrideEmail,
  allowOverride = true,
} = {}) {
  const hasOverride =
    typeof overrideEmail === 'string' && overrideEmail.trim().length > 0;
  const hasOauth =
    typeof oauthEmail === 'string' && oauthEmail.trim().length > 0;

  if (hasOverride) {
    if (!allowOverride) {
      throw new Error('Delivery email override is not permitted');
    }
    const email = normalizeEmail(overrideEmail);
    return {
      email,
      source: 'override',
      overridden: true,
      oauthEmail: hasOauth ? normalizeEmail(oauthEmail) : null,
    };
  }

  if (hasOauth) {
    const email = normalizeEmail(oauthEmail);
    return {
      email,
      source: 'oauth',
      overridden: false,
      oauthEmail: email,
    };
  }

  throw new Error('No valid delivery email available from OAuth or override');
}
