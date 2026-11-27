import { create } from "zustand";
import type { ResearchResult } from "../types";

interface ResearchState {
  result: ResearchResult | null;
  setResult: (result: ResearchResult) => void;
  clear: () => void;
}

export const useResearchStore = create<ResearchState>()((set) => ({
  result: null,
  setResult: (result) => set({ result }),
  clear: () => set({ result: null }),
}));

