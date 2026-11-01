import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'admin' | 'employee';

interface ProfileState {
  clientName: string | null;
  tenantSchema: string | null;
  authToken: string | null;
  userId: string | null;
  role: UserRole;
  profileStatus: 'inactive' | 'active';
  isAuthenticated: boolean; // ✅ اضافه شد تا بررسی وضعیت لاگین ساده‌تر شود

  setActivationProfile: (data: { clientName: string; tenantSchema: string; authToken: string; userId: string; role?: UserRole; }) => void;
  setTenantSchema: (schema: string, userId: string, role: UserRole) => void;
  setLoginProfile: (data: { userId: string; role: UserRole; tenantSchema: string }) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      clientName: null,
      tenantSchema: null,
      authToken: null,
      userId: null,
      role: 'employee',
      profileStatus: 'inactive',
      isAuthenticated: false, // مقدار اولیه

      setActivationProfile: (data) =>
        set({
          clientName: data.clientName,
          tenantSchema: data.tenantSchema,
          authToken: data.authToken,
          userId: data.userId,
          role: data.role || 'employee',
          profileStatus: 'active',
          isAuthenticated: true,
        }),

      setTenantSchema: (schema, userId, role) =>
        set({
          tenantSchema: schema,
          userId: userId,
          role: role,
          profileStatus: 'active',
          isAuthenticated: true,
        }),

      // ✅ متد لاگین جدید با ایمیل و پسورد
      setLoginProfile: (data) =>
        set({
          userId: data.userId,
          role: data.role,
          tenantSchema: data.tenantSchema,
          profileStatus: 'active',
          isAuthenticated: true,
        }),

      clearProfile: () =>
        set({ 
          clientName: null, 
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