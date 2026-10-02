import { useEffect, useState } from "react";
import {
  DEFAULT_SITE_SETTINGS,
  getSiteSettings,
  subscribeToSiteSettings,
  type SiteSettings,
} from "@/services/siteSettingsService";

export function useSiteSettings(): {
  settings: SiteSettings;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getSiteSettings().then((s) => {
      if (mounted) {
        setSettings(s);
        setLoading(false);
      }
    });

    const unsubscribe = subscribeToSiteSettings((s) => {
      if (mounted) {
        setSettings(s);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const refresh = async () => {
    const s = await getSiteSettings(true);
    setSettings(s);
  };

  return { settings, loading, refresh };
}
