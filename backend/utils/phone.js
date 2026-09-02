/**
 * ============================================================
 * PHONE UTILITY — International & E.164 Phone Normalization
 * ============================================================
 */

/**
 * Normalizes a raw phone input to standard E.164 format.
 * Supports Indian 10-digit formats, international prefixes, etc.
 * 
 * Examples:
 *   "9876543210"       -> "+919876543210"
 *   "09876543210"      -> "+919876543210"
 *   "919876543210"     -> "+919876543210"
 *   "+91 98765 43210"  -> "+919876543210"
 *   "+1 (555) 019-283" -> "+1555019283"
 */
function normalizePhoneNumber(rawPhone, defaultCountryCode = '91') {
    if (!rawPhone) return '';

    // Convert to string and trim
    let cleaned = String(rawPhone).trim();

    // Remove all whitespace, dashes, parens, dots
    cleaned = cleaned.replace(/[\s\-\(\)\.]/g, '');

    // If starts with +, extract digits after +
    if (cleaned.startsWith('+')) {
        const digitsOnly = cleaned.slice(1).replace(/\D/g, '');
        return digitsOnly ? `+${digitsOnly}` : '';
    }

    // Retain digits only
    const digits = cleaned.replace(/\D/g, '');
    if (!digits) return '';

    // Handle Indian numbers (10 digits starting with 6-9)
    if (digits.length === 10 && /^[6-9]/.test(digits)) {
        return `+${defaultCountryCode}${digits}`;
    }

    // Handle 11 digits starting with 0 (e.g. 09876543210 in India)
    if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
        return `+${defaultCountryCode}${digits.slice(1)}`;
    }

    // Handle 12 digits starting with 91 (e.g. 919876543210)
    if (digits.length === 12 && digits.startsWith('91')) {
        return `+${digits}`;
    }

    // Default fallback: prepend +
    return `+${digits}`;
}

/**
 * Validates whether a normalized phone string fits E.164 pattern (+ followed by 7 to 15 digits)
 */
function isValidE164(phone) {
    if (!phone) return false;
    return /^\+[1-9]\d{6,14}$/.test(phone);
}

module.exports = {
    normalizePhoneNumber,
    isValidE164
};
