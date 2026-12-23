const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value).trim());
}

// Accepts common local/international formats while requiring 7–15 digits.
export function isValidPhone(value) {
  const digits = String(value).replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidContact(value) {
  return isValidEmail(value) || isValidPhone(value);
}
