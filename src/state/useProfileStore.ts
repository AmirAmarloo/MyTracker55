import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'admin' | 'employee';

interface ProfileState {
  clientName: string | null;
  companyName: string | null;
  tenantSchema: string | null;
  authToken: string | null;
  userId: string | null;
  role: UserRole;
  profileStatus: 'inactive' | 'active';
  isAuthenticated: boolean;

  setActivationProfile: (data: {
    clientName: string;
    companyName?: string;
    tenantSchema: string;
    authToken: string;
    userId: string;
    role?: UserRole;
  }) => void;
  setTenantSchema: (schema: string, userId: string, role: UserRole, companyName?: string) => void;
  setLoginProfile: (data: {
    userId: string;
    role: UserRole;
    tenantSchema: string;
    companyName?: string;
  }) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      clientName: null,
      companyName: null,
      tenantSchema: null,
      authToken: null,
      userId: null,
      role: 'employee',
      profileStatus: 'inactive',
      isAuthenticated: false,

      setActivationProfile: (data) =>
        set({
          clientName: data.clientName,
          companyName: data.companyName || data.clientName || null,
          tenantSchema: data.tenantSchema,
          authToken: data.authToken,
          userId: data.userId,
          role: data.role || 'employee',
          profileStatus: 'active',
          isAuthenticated: true,
        }),

      setTenantSchema: (schema, userId, role, companyName) =>
        set((state) => ({
          tenantSchema: schema,
          userId: userId,
          role: role,
          companyName: companyName ?? state.companyName,
          profileStatus: 'active',
          isAuthenticated: true,
        })),

      setLoginProfile: (data) =>
        set({
          userId: data.userId,
          role: data.role,
          tenantSchema: data.tenantSchema,
          companyName: data.companyName || null,
          profileStatus: 'active',
          isAuthenticated: true,
        }),

      clearProfile: () =>
        set({
          clientName: null,
          companyName: null,
          tenantSchema: null,
          authToken: null,
          userId: null,
          role: 'employee',
          profileStatus: 'inactive',
          isAuthenticated: false,
        }),
    }),
    {
      name: 'profile-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);