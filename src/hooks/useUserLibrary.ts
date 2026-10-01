import { useCallback, useEffect, useState } from "react";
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

  const isSaved = useCallback((paperId: string) => isPaperSaved(paperId), []);
  const save = useCallback((paper: QuestionPaper) => savePaper(paper), []);
  const removeSaved = useCallback((paperId: string) => removeSavedPaper(paperId), []);
  const toggleSave = useCallback((paper: QuestionPaper) => toggleSavePaper(paper), []);
  const recordView = useCallback((paper: QuestionPaper) => recordRecentlyViewed(paper), []);
  const clearRecent = useCallback(() => clearRecentlyViewed(), []);
  const clearSaved = useCallback(() => clearSavedPapers(), []);

  return {
    savedPapers,
    recentPapers,
    isSaved,
    save,
    removeSaved,
    toggleSave,
    recordView,
    clearRecent,
    clearSaved,
  };
}
