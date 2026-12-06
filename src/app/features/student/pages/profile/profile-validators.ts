export function isEgyptianMobile(value: string): boolean {
  return /^(010|011|012|015)\d{8}$/.test(value.trim());
}
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
