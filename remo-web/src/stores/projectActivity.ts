// src/stores/projectActivity.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";

type State = {
  viewed: Record<string, true>;     // проект открыт (просто просмотрен)
  contacted: Record<string, true>;  // по проекту нажали "Связаться" (создан диалог)

  markAsViewed: (id: string | number) => void;
  markAsContacted: (id: string | number) => void;

  isViewed: (id: string | number) => boolean;
  isContacted: (id: string | number) => boolean;

  reset: () => void;
};

export const useProjectActivity = create<State>()(
  persist(
    (set, get) => ({
      viewed: {},
      contacted: {},

      markAsViewed: (id) =>
        set((s) => ({ viewed: { ...s.viewed, [String(id)]: true } })),

      markAsContacted: (id) =>
        set((s) => ({ contacted: { ...s.contacted, [String(id)]: true } })),

      isViewed: (id) => Boolean(get().viewed[String(id)]),
      isContacted: (id) => Boolean(get().contacted[String(id)]),

      reset: () => set({ viewed: {}, contacted: {} }),
    }),
    {
      name: "project-activity", // сохранится в localStorage
      version: 1,
    }
  )
);
