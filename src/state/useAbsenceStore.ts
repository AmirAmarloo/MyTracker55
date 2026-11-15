import { create } from 'zustand';
import { useProfileStore } from './useProfileStore';
import { API_BASE_URL } from '../utils/config';

export interface AbsenceItem {
  id?: string;
  absenceType: 'urlaub' | 'krankheit';
  startDate: string;
  endDate: string;
  note?: string;
  isApproved?: boolean;
  approvalStatus?: string; // 'approved', 'rejected', 'pending'
}

interface AbsenceState {
  absences: AbsenceItem[];
  isLoading: boolean;
  submitAbsence: (absence: AbsenceItem) => Promise<boolean>;
  fetchAbsences: (userId?: string) => Promise<void>; // 🌟 قابلیت دریافت بر اساس کاربر یا همه
  updateApproval: (absenceId: string, status: string) => Promise<boolean>;
}

export const useAbsenceStore = create<AbsenceState>((set, get) => ({
  absences: [],
  isLoading: false,

  submitAbsence: async (absence) => {
    const { tenantSchema, userId } = useProfileStore.getState(); // 👈 گرفتن userId واقعی
    if (!tenantSchema) return false;

    const targetUser = userId || 'usr_default';

    set({ isLoading: true });
    try {
      const response = await fetch(`${API_BASE_URL}/absences/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          userId: targetUser, // 👈 ارسال آیدی واقعی به جای متن ثابت
          ...absence,
        }),
      });

      if (response.ok) {
        await get().fetchAbsences(targetUser);
        set({ isLoading: false });
        return true;
      }
    } catch (e) {
      console.error('Absence submission error:', e);
    }
    set({ isLoading: false });
    return false;
  },

  // 🌟 اصلاح fetchAbsences برای پشتیبانی از پنل ادمین (دریافت همه یا کاربر خاص)
  fetchAbsences: async (userId?: string) => {
    const { tenantSchema } = useProfileStore.getState();
    if (!tenantSchema) return;

    try {
      // اگر userId پاس داده شود فیلتر می‌کند، وگرنه همه درخواست‌های تننت را برای ادمین می‌آورد
      let url = `${API_BASE_URL}/absences/list?tenantSchema=${tenantSchema}`;
      if (userId) {
        url += `&user_id=${userId}`;
      }

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        set({ absences: data.absences || [] });
      }
    } catch (e) {
      console.error('Fetch absences error:', e);
    }
  },
  updateApproval: async (absenceId, status) => {
    const { tenantSchema } = useProfileStore.getState();
    if (!tenantSchema) return false;

    try {
      const response = await fetch(`${API_BASE_URL}/admin/absences/approval`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          absenceId,
          status, // 'approved' یا 'rejected'
        }),
      });

      if (response.ok) {
        // 🌟 آپدیت آنی استیت محلی برای اینکه رکورد بلافاصله از لیست حذف شود
        set({
          absences: get().absences.map(item => 
            (item.id === absenceId)
              ? { ...item, approvalStatus: status }
              : item
          )
        });

        await get().fetchAbsences(); 
        return true;
      } else {
        const errData = await response.json();
        console.error('Server error response:', errData);
      }
    } catch (e) {
      console.error('Update absence approval error:', e);
    }
    return false;
  },
}));