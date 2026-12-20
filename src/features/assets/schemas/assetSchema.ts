import { z } from 'zod';

export const assetSchema = z.object({
  assetType: z.string().min(1, 'Please select an asset type'),
  assetName: z.string().min(1, 'Asset name is required'),
  brand: z.string().min(1, 'Brand is required'),
  model: z.string().min(1, 'Model is required'),
  category: z.string().min(1, 'Please select a category'),
  serialNo: z.string().min(1, 'Serial number is required'),
  purchaseDate: z.string().min(1, 'Purchase date is required'),
  purchaseCostINR: z.number({ error: 'Purchase cost must be a number' }).min(0, 'Purchase cost cannot be negative'),
  vendor: z.string().min(1, 'Vendor is required'),
  warrantyExpiry: z.string().min(1, 'Warranty expiry date is required'),
  location: z.string().min(1, 'Location is required'),
  notes: z.string().optional(),
});

export type AssetFormData = z.infer<typeof assetSchema>;
