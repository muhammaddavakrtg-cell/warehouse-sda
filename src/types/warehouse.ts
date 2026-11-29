export type TransactionType = 'MASUK' | 'KELUAR';

export type StockStatus = 'AMAN' | 'MENIPIS' | 'HABIS';

export type MaterialUnit = 'PCS' | 'EA' | 'SET' | 'BOX' | 'METER' | 'LINK' | 'CAN' | 'SHEET';

export type MaterialCategory =
  | 'Elektrikal'
  | 'Mekanikal'
  | 'Packaging'
  | 'Safety & APD'
  | 'Raw Material'
  | 'Consumable';

export interface Material {
  id: string;
  qcode: string;
  name: string;
  category: MaterialCategory;
  unit: MaterialUnit;
  currentStock: number;
  minStock: number;
  location: string;
  updatedAt: string;
  createdAt: string;
}

export interface StockLog {
  id: string;
  materialId: string;
  materialqcode: string;
  materialName: string;
  materialUnit: MaterialUnit;
  type: TransactionType;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  party: string; // Supplier (MASUK) atau Pemohon/Proyek (KELUAR)
  pic: string; // Penanggung jawab
  notes: string;
  createdAt: string;
}

export interface CreateMaterialInput {
  qcode: string;
  name: string;
  category: MaterialCategory;
  unit: MaterialUnit;
  currentStock: number;
  minStock: number;
  location: string;
}

export interface UpdateMaterialInput {
  qcode: string;
  name: string;
  category: MaterialCategory;
  unit: MaterialUnit;
  minStock: number;
  location: string;
}

export interface StockTransactionInput {
  materialId: string;
  type: TransactionType;
  quantity: number;
  party: string;
  pic: string;
  notes: string;
}

export interface ToastMessage {
  id: string;
  variant: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export type AccessLevel = 'admin' | 'staff' | 'member';

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: AccessLevel;
  canEdit: boolean;
  avatarUrl?: string;
}

export type ActivityEvent = 'LOGIN' | 'LOGOUT' | 'LOGOUT_IDLE' | 'REGISTER';

export interface ActivityLog {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  role: string;
  event: string;
  userAgent: string;
  createdAt: string;
}

export function getAccessRoleLabel(role?: string): string {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'staff':
      return 'Staff';
    default:
      return 'Member';
  }
}