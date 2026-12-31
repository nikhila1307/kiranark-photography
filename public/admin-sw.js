const CACHE = "kiranark-admin-shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request)),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/admin/notifications";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url.includes("/admin"));
      if (existing) {
        existing.focus();
        if ("navigate" in existing) return existing.navigate(url);
        return existing;
      }
      return self.clients.openWindow(url);
    }),
  );
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag !== "studio-reminders") return;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      if (clients.length > 0) {
        clients.forEach((client) => client.postMessage({ type: "CHECK_STUDIO_REMINDERS" }));
        return;
      }

      return self.registration.showNotification("KIRANARK Studio", {
        body: "Open the studio app to check new enquiries and upcoming bookings.",
        icon: "/icons/admin-192.png",
        badge: "/icons/admin-192.png",
        tag: "studio-reminder-check",
        data: { url: "/admin/notifications" },
      });
    }),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
