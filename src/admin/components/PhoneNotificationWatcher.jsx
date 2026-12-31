import { useEffect, useState } from "react";

import {
  checkStudioReminders,
  phoneAlertsEnabled,
  registerAdminApp,
  watchLiveStudioAlerts,
} from "../services/phoneNotificationService";

export default function PhoneNotificationWatcher() {
  const [enabled, setEnabled] = useState(() => phoneAlertsEnabled());

  useEffect(() => {
    registerAdminApp().catch((error) => {
      console.warn("Admin app registration failed:", error);
    });

    const syncEnabled = () => setEnabled(phoneAlertsEnabled());
    window.addEventListener("kiranark-phone-alerts", syncEnabled);
    window.addEventListener("focus", syncEnabled);

    return () => {
      window.removeEventListener("kiranark-phone-alerts", syncEnabled);
      window.removeEventListener("focus", syncEnabled);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const stopWatching = watchLiveStudioAlerts();

    checkStudioReminders().catch((error) => {
      console.warn("Studio reminder check failed:", error);
    });

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        checkStudioReminders().catch((error) => {
          console.warn("Studio reminder check failed:", error);
        });
      }
    };

    const onMessage = (event) => {
      if (event.data?.type === "CHECK_STUDIO_REMINDERS") {
        checkStudioReminders().catch((error) => {
          console.warn("Studio reminder check failed:", error);
        });
      }
    };

    const interval = window.setInterval(() => {
      checkStudioReminders().catch((error) => {
        console.warn("Studio reminder check failed:", error);
      });
    }, 30 * 60 * 1000);

    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onMessage);

    return () => {
      stopWatching();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [enabled]);

  return null;
}
