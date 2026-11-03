import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { translations } from '../i18n/translations';

type Language = 'en' | 'de';

interface LanguageState {
  locale: Language;
  setLocale: (lang: Language) => Promise<void>;
  loadLocale: () => Promise<void>;
  t: (key: keyof typeof translations['en']) => string;
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  locale: 'de', // پیش‌فرض روی زبان آلمانی تنظیم شده است
  
  setLocale: async (lang) => {
    set({ locale: lang });
    await AsyncStorage.setItem('@app_locale', lang);
  },

  loadLocale: async () => {
    try {
      const savedLang = await AsyncStorage.getItem('@app_locale');
      if (savedLang === 'en' || savedLang === 'de') {
        set({ locale: savedLang });
      }
    } catch (e) {
      console.error('Failed to load locale:', e);
    }
  },

  t: (key) => {
    const currentLang = get().locale;
    return translations[currentLang][key] || translations['en'][key] || key;
  },
}));