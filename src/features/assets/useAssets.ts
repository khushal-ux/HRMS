import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { canManageAssets } from './permissions';
import { assignAssetToEmployee, createAsset, createMaintenanceLog, deleteAsset, getAllAssets, getAssetById, getMaintenanceLogs, getMyAssets, importAssets, returnAssetFromEmployee, setMaintenanceOutcome, transitionAssetStatus, updateAsset } from './assetsApi';
import type { AssetCsvRow } from './csvImport';
import type { AssetAssignmentInput, AssetInput, AssetStatusTransition, MaintenanceInput, MaintenanceOutcome, ManualAssetStatus } from './types';

/** The employeeId is part of every query key, like the other modules. */
export const assetKeys = {
  all: ['assets'] as const,
  admin: (employeeId: string) => ['assets', 'admin', employeeId] as const,
  detail: (id: string) => ['assets', 'detail', id] as const,
  maintenance: (id: string) => ['assets', 'maintenance', id] as const,
  mine: (employeeId: string) => ['assets', 'mine', employeeId] as const,
};

/** True when the signed-in user is HR or Admin (see permissions.ts). */
export function useCanManageAssets(): boolean {
  const { user } = useAuth();
  return canManageAssets(user);
}

/** HR / Admin: every asset in the company. */
export function useAllAssets() {
  const { user } = useAuth();
  const canManage = useCanManageAssets();
  return useQuery({ queryKey: assetKeys.admin(user.employeeId), queryFn: getAllAssets, enabled: canManage });
}
export function useAssetDetails(id: string | null) {
  return useQuery({ queryKey: assetKeys.detail(id ?? ''), queryFn: () => getAssetById(id!), enabled: Boolean(id) });
}

export function useMaintenanceLogs(assetId: string | null) {
  return useQuery({ queryKey: assetKeys.maintenance(assetId ?? ''), queryFn: () => getMaintenanceLogs(assetId!), enabled: Boolean(assetId) });
}

/** Any signed-in employee: only the assets assigned to them. */
export function useMyAssets() {
  const { user } = useAuth();
  return useQuery({ queryKey: assetKeys.mine(user.employeeId), queryFn: () => getMyAssets(user.employeeId) });
}

function useRefreshAssets() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: assetKeys.all });
}

export function useCreateAsset() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: (input: AssetInput) => createAsset(input), onSuccess: refresh });
}

export function useUpdateAsset() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: AssetInput }) => updateAsset(id, input), onSuccess: refresh });
}

export function useAssignAsset() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: AssetAssignmentInput }) => assignAssetToEmployee(id, input), onSuccess: refresh });
}

export function useReturnAsset() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: ManualAssetStatus }) => returnAssetFromEmployee(id, status), onSuccess: refresh });
}

export function useChangeAssetStatus() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: AssetStatusTransition }) => transitionAssetStatus(id, status), onSuccess: refresh });
}

export function useDeleteAsset() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: (id: string) => deleteAsset(id), onSuccess: refresh });
}

export function useCreateMaintenanceLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assetId, input }: { assetId: string; input: MaintenanceInput }) => createMaintenanceLog(assetId, input),
    onSuccess: (_log, { assetId }) => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all });
      void queryClient.invalidateQueries({ queryKey: assetKeys.detail(assetId) });
      void queryClient.invalidateQueries({ queryKey: assetKeys.maintenance(assetId) });
    },
  });
}

export function useSetMaintenanceOutcome() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assetId, logId, status }: { assetId: string; logId: string; status: MaintenanceOutcome }) => setMaintenanceOutcome(assetId, logId, status),
    onSuccess: (_log, { assetId }) => {
      void queryClient.invalidateQueries({ queryKey: assetKeys.all });
      void queryClient.invalidateQueries({ queryKey: assetKeys.detail(assetId) });
      void queryClient.invalidateQueries({ queryKey: assetKeys.maintenance(assetId) });
    },
  });
}

export function useImportAssets() {
  const refresh = useRefreshAssets();
  return useMutation({ mutationFn: ({ file, rows }: { file: File; rows: AssetCsvRow[] }) => importAssets(file, rows), onSuccess: refresh });
}
