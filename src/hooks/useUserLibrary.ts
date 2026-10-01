import { useEffect, useState } from "react";
import {
  clearRecentlyViewed,
  clearSavedPapers,
  getRecentlyViewed,
  getSavedPapers,
  isPaperSaved,
  LIBRARY_EVENT_NAME,
  type LibraryPaperMeta,
  recordRecentlyViewed,
  removeSavedPaper,
  savePaper,
  toggleSavePaper,
} from "@/services/userLibraryService";
import type { QuestionPaper } from "@/types";

export function useUserLibrary() {
  const [savedPapers, setSavedPapers] = useState<LibraryPaperMeta[]>(() => getSavedPapers());
  const [recentPapers, setRecentPapers] = useState<LibraryPaperMeta[]>(() => getRecentlyViewed());

  useEffect(() => {
    const handleUpdate = () => {
      setSavedPapers(getSavedPapers());
      setRecentPapers(getRecentlyViewed());
    };

    window.addEventListener(LIBRARY_EVENT_NAME, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(LIBRARY_EVENT_NAME, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  return {
    savedPapers,
    recentPapers,
    isSaved: (paperId: string) => isPaperSaved(paperId),
    save: (paper: QuestionPaper) => savePaper(paper),
    removeSaved: (paperId: string) => removeSavedPaper(paperId),
    toggleSave: (paper: QuestionPaper) => toggleSavePaper(paper),
    recordView: (paper: QuestionPaper) => recordRecentlyViewed(paper),
    clearRecent: () => clearRecentlyViewed(),
    clearSaved: () => clearSavedPapers(),
  };
}
