import { create } from "zustand";

export const useAppStore = create((set) => ({
  preferredSummaryStyle: "balanced",
  setPreferredSummaryStyle: (preferredSummaryStyle) => set({ preferredSummaryStyle }),
}));
