export interface ExtractedContacts {
  phone: string;
  email: string;
}

const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const phonePattern = /(?:\+?\d[\d\s().-]{7,}\d)/g;

function isLikelyPhone(value: string): boolean {
  const normalized = value.trim();
  const digits = normalized.replace(/\D/g, '');

  if (digits.length < 10 || digits.length > 16) return false;
  if (/^1?0{6,}$/.test(digits)) return false;
  if (new Set(digits).size <= 2 && digits.length > 8) return false;
  if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(normalized)) return false;
  if (/^20\d{2}/.test(digits) && digits.length <= 10) return false;

  return true;
}

export function extractContacts(text: string): ExtractedContacts {
  const email = text.match(emailPattern)?.[0] ?? '';
  const phone = text.match(phonePattern)?.find(isLikelyPhone)?.trim() ?? '';

  return {
    email,
    phone,
  };
}
