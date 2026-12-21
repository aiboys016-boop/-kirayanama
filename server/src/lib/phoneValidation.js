/**
 * Phone validation utility — shared across all features.
 * Ensures: 10-digit Indian mobile numbers, proper formatting, duplicate prevention.
 */

/**
 * Extract just the digits from any phone input.
 * "+91 98765 43210" → "919876543210"
 * "9876543210" → "9876543210"
 */
export const extractDigits = (phone) => String(phone || '').replace(/\D/g, '');

/**
 * Get the last 10 digits (Indian mobile number).
 * "+91 98765 43210" → "9876543210"
 */
export const last10Digits = (phone) => extractDigits(phone).slice(-10);

/**
 * Validate that a phone number is a valid 10-digit Indian mobile number.
 * Returns { valid, digits, error }
 */
export const validatePhone = (phone) => {
  const digits = extractDigits(phone);
  if (!digits) {
    return { valid: false, digits: '', error: 'Phone number is required' };
  }
  if (digits.length < 10) {
    return { valid: false, digits, error: 'Phone number must be at least 10 digits' };
  }
  if (digits.length > 12) {
    return { valid: false, digits, error: 'Phone number is too long' };
  }
  const last10 = digits.slice(-10);
  // Indian mobile numbers start with 6-9
  if (!/^[6-9]\d{9}$/.test(last10)) {
    return { valid: false, digits, error: 'Enter a valid 10-digit mobile number' };
  }
  return { valid: true, digits, last10 };
};

/**
 * Normalise a phone number to standard format: "+91 98765 43210"
 */
export const formatPhone = (phone) => {
  const d = last10Digits(phone);
  if (!d) return phone || '';
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
};

/**
 * Build a regex to match a phone number regardless of formatting.
 * Used for duplicate checks.
 */
export const phoneRegex = (phone) => {
  const d = last10Digits(phone);
  if (!d) return null;
  // Match the 10 digits in any format: 9876543210, +91 98765 43210, 98765-43210, etc.
  return new RegExp(`${d.split('').join('\\D*')}$`);
};
