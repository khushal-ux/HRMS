import { MAINTENANCE_TYPES, type MaintenanceInput } from './types';

/** One message per field that is wrong. An empty object means the input is fine. */
export type MaintenanceErrors = Partial<Record<keyof MaintenanceInput, string>>;

/** True only for real calendar dates written as YYYY-MM-DD (rejects 2026-02-31). */
function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/**
 * The rules for a maintenance log, written once.
 * The store uses them to refuse bad data, and the form (later) uses the same
 * function to show messages next to the fields.
 */
export function validateMaintenanceInput(input: MaintenanceInput): MaintenanceErrors {
  const errors: MaintenanceErrors = {};
  if (!MAINTENANCE_TYPES.includes(input.maintenanceType)) errors.maintenanceType = 'Choose a maintenance type';
  const description = input.description.trim();
  if (description.length < 3 || description.length > 500) errors.description = 'Description must be 3 to 500 characters';
  const vendor = input.vendor.trim();
  if (vendor.length < 2 || vendor.length > 100) errors.vendor = 'Vendor must be 2 to 100 characters';
  if (!isRealDate(input.sentForRepairAt)) errors.sentForRepairAt = 'Enter a valid date';
  return errors;
}
