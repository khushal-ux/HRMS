import type { MaintenanceLog } from './types';

/**
 * Demo maintenance logs, copied into localStorage the first time the module loads.
 * They match the demo assets: AST-0016 is "Under Repair", AST-0017 is "Retired".
 */
export const maintenanceSeed: MaintenanceLog[] = [
  {
    id: 'MNT-0003', assetId: 'AST-0016', maintenanceType: 'REPAIR',
    description: 'Battery swelling and trackpad lifting. Sent for battery and top-cover replacement.',
    sentForRepairAt: '2026-11-20', vendor: 'HP Authorised Service Centre, Chandigarh',
    status: 'IN_PROGRESS', createdAt: '2026-11-20T10:15:00.000Z', updatedAt: '2026-11-20T10:15:00.000Z',
  },
  {
    id: 'MNT-0002', assetId: 'AST-0007', maintenanceType: 'REPAIR',
    description: 'Keyboard keys not responding. Keyboard replaced.',
    sentForRepairAt: '2025-03-10', vendor: 'TechFix Services, Mohali',
    status: 'COMPLETED', createdAt: '2025-03-10T09:30:00.000Z', updatedAt: '2025-03-14T16:45:00.000Z',
  },
  {
    id: 'MNT-0001', assetId: 'AST-0017', maintenanceType: 'REPAIR',
    description: 'Microphone no longer works. Vendor confirmed it cannot be repaired.',
    sentForRepairAt: '2025-06-02', vendor: 'TechFix Services, Mohali',
    status: 'SCRAPPED', createdAt: '2025-06-02T11:00:00.000Z', updatedAt: '2025-06-05T13:20:00.000Z',
  },
];