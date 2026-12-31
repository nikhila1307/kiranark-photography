import { useEffect, useState } from "react";
import { Bell, Download, LoaderCircle, Smartphone } from "lucide-react";

import {
  bindInstallPromptListener,
  enablePhoneAlerts,
  getDeferredInstallPrompt,
  getPhoneAlertStatus,
  promptAdminInstall,
  registerAdminApp,
  showStudioNotification,
} from "../services/phoneNotificationService";

export default function PhoneNotificationSettings({ compact = false }) {
  const [status, setStatus] = useState(() => getPhoneAlertStatus());
  const [installAvailable, setInstallAvailable] = useState(
    Boolean(getDeferredInstallPrompt()),
  );
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    registerAdminApp().catch((err) => {
      console.warn("Admin app registration failed:", err);
    });

    const refresh = () => setStatus(getPhoneAlertStatus());
    const unbind = bindInstallPromptListener((prompt) => {
      setInstallAvailable(Boolean(prompt));
      refresh();
    });

    window.addEventListener("kiranark-phone-alerts", refresh);
    return () => {
      unbind();
      window.removeEventListener("kiranark-phone-alerts", refresh);
    };
  }, []);

  async function handleEnable() {
    setBusy("enable");
    setError("");
    setMessage("");

    try {
      const next = await enablePhoneAlerts();
      setStatus(next);
      setMessage("Phone notifications are on.");
    } catch (err) {
      setStatus(getPhoneAlertStatus());
      setError(err.message || "Unable to turn on phone notifications.");
    } finally {
      setBusy("");
    }
  }

  async function handleTest() {
    setBusy("test");
    setError("");
    setMessage("");

    try {
      await showStudioNotification({
        title: "KIRANARK Studio",
        body: "This is a test alert from the studio app.",
        url: "/admin/notifications",
        tag: "studio-alert-test",
      });
      setMessage("Test notification sent. Check the phone notification shade.");
    } catch (err) {
      setError(err.message || "Unable to send a test notification.");
    } finally {
      setBusy("");
    }
  }

  async function handleInstall() {
    setBusy("install");
    setError("");
    setMessage("");

    try {
      const accepted = await promptAdminInstall();
      setInstallAvailable(Boolean(getDeferredInstallPrompt()));
      setStatus(getPhoneAlertStatus());
      setMessage(
        accepted
          ? "Studio app installed. Open it from the home screen."
          : "Install was cancelled.",
      );
    } catch (err) {
      setError(err.message || "Unable to install the studio app.");
    } finally {
      setBusy("");
    }
  }

  const statusLabel = !status.supported
    ? "This browser cannot show phone notifications."
    : status.permission === "denied"
      ? "Notifications are blocked on this phone."
      : status.enabled
        ? "Phone notifications are on."
        : "Phone notifications are off.";

  return (
    <section
      className={`border border-[#E4E0D7] bg-white ${
        compact ? "p-5" : "p-5 sm:p-7"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-[#F3F0E8] p-2.5 text-[#A58B69]">
          <Smartphone size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-xl text-[#171A18]">
            Phone notifications
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#747970]">
            Install this studio app on the phone, then turn on alerts for new
            enquiries, new bookings, upcoming events, follow-ups, invoices, and
            tasks.
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm text-[#343B35]">{statusLabel}</p>

      <p className="mt-2 text-xs leading-5 text-[#747970]">
        {status.installed
          ? "This studio app is open from the home screen."
          : "On Android, use Install app or Add to Home screen. On iPhone, open this page in Safari, tap Share, then Add to Home Screen. Open the home screen icon and turn notifications on."}
      </p>

      <p className="mt-2 text-xs leading-5 text-[#747970]">
        New enquiries and bookings pop up while the studio app is open or
        recently in the background. Due reminders are checked when the app is
        opened, and on Android they can also be checked later in the day.
      </p>

      {error && (
        <p className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {message && (
        <p className="mt-4 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {!status.enabled && (
          <button
            type="button"
            onClick={handleEnable}
            disabled={Boolean(busy) || !status.supported || status.permission === "denied"}
            className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] disabled:opacity-60"
          >
            {busy === "enable" ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Bell size={16} />
            )}
            Turn on phone notifications
          </button>
        )}

        {status.enabled && (
          <button
            type="button"
            onClick={handleTest}
            disabled={Boolean(busy)}
            className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] disabled:opacity-60"
          >
            {busy === "test" ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Bell size={16} />
            )}
            Send test notification
          </button>
        )}

        {installAvailable && !status.installed && (
          <button
            type="button"
            onClick={handleInstall}
            disabled={Boolean(busy)}
            className="inline-flex items-center justify-center gap-2 border border-[#DED9CF] px-5 py-3 text-sm disabled:opacity-60"
          >
            {busy === "install" ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Download size={16} />
            )}
            Install studio app
          </button>
        )}
      </div>
    </section>
  );
}
