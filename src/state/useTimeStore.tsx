import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { useProfileStore } from './useProfileStore';
import { API_BASE_URL } from '../utils/config';
import * as Notifications from 'expo-notifications';


export interface BreakEntry {
  id: string;
  startTime: number;
  endTime?: number | null;
  duration?: number;
}

export interface TimeEntry {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  startTime: number;
  endTime?: number | null;
  duration?: number;
  breaks?: BreakEntry[];
  totalBreakDuration?: number;
  approvalStatus?: 'approved' | 'rejected' | 'pending';
  synced: boolean;
  userId: string | null;
  note?: string;
  
}

interface TimeState {
  activeEntry: TimeEntry | null;
  activeBreak: BreakEntry | null;
  entries: TimeEntry[];
  startEntry: (projectId: string, projectName: string, company: string) => void;
  pauseEntry: () => void;
  resumeEntry: () => void;
  stopActiveEntry: () => Promise<void>;
  clearAllEntries: () => void;
  syncWithBackend: () => Promise<void>;
  checkCompliance: () => void;
}




export const useTimeStore = create<TimeState>()(
  persist(
    (set, get) => ({
      activeEntry: null,
      activeBreak: null,
      entries: [],
      checkCompliance: () => {
        const { activeEntry, activeBreak } = get();
        if (!activeEntry || activeBreak) return;

        // محاسبه زمان سپری شده به دقیقه
        const elapsedMinutes = Math.round((Date.now() - activeEntry.startTime) / (1000 * 60));
        const breakMins = activeEntry.totalBreakDuration || 0;

        // اگر کار خالص از ۶ ساعت (۳۶۰ دقیقه) گذشت و استراحت کمتر از ۳۰ دقیقه بود
        if (elapsedMinutes > 360 && breakMins < 30) {
          sendArbZGWarningNotification(
            "Sie haben die Grenze von 6 Stunden Arbeitszeit erreicht. Bitte erfassen Sie Ihre 30-minütige Pause."
          );
        }
      },
      startEntry: (projectId: string, projectName: string, company: string) => {
        const newEntry: TimeEntry = {
          id: uuidv4(),
          projectId,
          projectName,
          clientName: company,
          startTime: Date.now(),
          endTime: null,
          duration: 0,
          breaks: [],
          totalBreakDuration: 0,
          synced: false,
          userId: null,
          note: '',
        };
        set({ activeEntry: newEntry, activeBreak: null });
      },

      pauseEntry: () => {
        const { activeEntry, activeBreak } = get();
        if (!activeEntry || activeBreak) return;

        const newBreak: BreakEntry = {
          id: uuidv4(),
          startTime: Date.now(),
          endTime: null,
          duration: 0,
        };

        set({ activeBreak: newBreak });
      },

      resumeEntry: () => {
        const { activeEntry, activeBreak } = get();
        if (!activeEntry || !activeBreak) return;

        const endTime = Date.now();
        const breakDurationMinutes = Math.round((endTime - activeBreak.startTime) / (1000 * 60));
        const validDuration = breakDurationMinutes > 0 ? breakDurationMinutes : 1;

        const completedBreak: BreakEntry = {
          ...activeBreak,
          endTime,
          duration: breakDurationMinutes > 0 ? breakDurationMinutes : 1,
        };

        const existingBreaks = activeEntry.breaks || [];
        const updatedBreaks = [...existingBreaks, completedBreak];
        const newTotalBreakDuration = (activeEntry.totalBreakDuration || 0) + validDuration;
        //const newTotalBreakDuration = (activeEntry.totalBreakDuration || 0) + completedBreak.duration;

        set({
          activeEntry: {
            ...activeEntry,
            breaks: updatedBreaks,
            totalBreakDuration: newTotalBreakDuration,
          },
          activeBreak: null,
        });
      },

      stopActiveEntry: async () => {
        const { activeEntry, activeBreak, entries, resumeEntry, syncWithBackend } = get();
        if (!activeEntry) return;

        if (activeBreak) {
          resumeEntry();
        }

        const latestState = get();
        const currentActive = latestState.activeEntry;
        if (!currentActive) return;

        const endTime = Date.now();
        const rawDurationMinutes = Math.round((endTime - currentActive.startTime) / (1000 * 60));
        const netDurationMinutes = Math.max(0, rawDurationMinutes - (currentActive.totalBreakDuration || 0));

        const completedEntry: TimeEntry = {
          ...currentActive,
          endTime,
          duration: netDurationMinutes > 0 ? netDurationMinutes : 1,
        };

        set({
          activeEntry: null,
          activeBreak: null,
          entries: [completedEntry, ...entries],
        });

        // سینک خودکار بلافاصله پس از ثبت
        await syncWithBackend();
      },

      clearAllEntries: () => set({ entries: [], activeEntry: null, activeBreak: null }),

      syncWithBackend: async () => {
        const tenantSchema = useProfileStore.getState().tenantSchema;
        const userId = useProfileStore.getState().userId; // دریافت شناسه کاربر جاری
        const unSyncedEntries = get().entries.filter((e) => !e.synced);

        if (unSyncedEntries.length === 0 || !tenantSchema) return;

        try {
          const payload = {
            tenantSchema: tenantSchema,
            userId: userId || 'unknown_user',
            entries: unSyncedEntries.map((e) => ({
              id: e.id, // ارسال UUID یکتا برای حفظ Idempotency
              projectId: e.projectId,
              projectName: e.projectName,
              clientName: e.clientName || '',
              startTime: e.startTime,
              endTime: e.endTime || null,
              duration: e.duration || 0,
              note: e.note || '',
            })),
          };

          console.log("Sending sync payload:", payload);

          const response = await fetch(`${API_BASE_URL}/time-entries/sync-batch`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });

          const data = await response.json();
          console.log("Sync response from server:", data);

          if (response.ok) {
            set((state) => ({
              entries: state.entries.map((entry) => {
                // بررسی اینکه آیا این رکورد توسط سرور تضاد خورده است یا خیر
                const hasConflict = data.conflicts?.some((c: any) => c.id === entry.id);
                const wasUnSynced = unSyncedEntries.some((u) => u.id === entry.id);
                console.log(`Entry ID: ${entry.id}, wasUnSynced: ${wasUnSynced}, hasConflict: ${hasConflict}`);
                // اگر جزو رکوردهای ارسالی بود و تضادی نداشت، علامت synced را true کن
                if (wasUnSynced && !hasConflict) {
                  return { ...entry, synced: true };
                }
                return entry;
              }),
            }));

            if (data.conflicts && data.conflicts.length > 0) {
              console.log('Sync conflicts detected and skipped:', data.conflicts);
            }
          }
        } catch (error) {
          console.log('Background Sync Warning (Will retry later):', error);
        }
      },

    }),
    {
      name: 'time-entries-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// تابعی برای ارسال هشدار قانونی ArbZG
export async function sendArbZGWarningNotification(message: string) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '⚠️ ArbZG Compliance Warning',
      body: message,
      sound: true,
    },
    trigger: null, // ارسال فوری
  });
}