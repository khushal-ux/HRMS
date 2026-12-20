export const maskAadhaar = (value: string): string => {
  const digits = value.replace(/\D/g, "");

  if (!digits) return "";

  return `XXXX-XXXX-${digits.slice(-4)}`;
};