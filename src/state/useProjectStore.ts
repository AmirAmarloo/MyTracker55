import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ProjectItem {
  id: string;
  name: string;
  description?: string;
  isActive: boolean; 
  clientName: string;
  clearProjects?: () => void;
}

interface ProjectState {
  projects: ProjectItem[];
  setProjects: (projects: ProjectItem[]) => void;
  addProject: (project: ProjectItem) => void;
  updateProject: (id: string, name: string, description?: string, isActive?: boolean) => void;
  deleteProject: (id: string) => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      projects: [],
      
      setProjects: (projects: ProjectItem[]) => set({ projects }),
      clearProjects: () => set({ projects: [] }),

      addProject: (project: ProjectItem) => 
        set((state) => ({ projects: [project, ...state.projects] })),

      // 👈 اضافه شدن تابع updateProject که باعث خطا شده بود
      updateProject: (id: string, name: string, description?: string, isActive?: boolean) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id
              ? {
                  ...p,
                  name,
                  description: description !== undefined ? description : p.description,
                  isActive: isActive !== undefined ? isActive : p.isActive,
                }
              : p
          ),
        })),

      deleteProject: (id: string) =>
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== id),
        })),
    }),
    {
      name: 'projects-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
