import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";

import { db } from "../../firebase/firebase";

const ENABLED_KEY = "kiranark.phoneAlerts.enabled";
const REMINDED_KEY = "kiranark.phoneAlerts.reminded";
const QUERY_LIMIT = 40;
const LIVE_LIMIT = 15;
const UPCOMING_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

let deferredInstallPrompt = null;
let installListenerBound = false;

function canUseDom() {
  return typeof window !== "undefined";
}

export function phoneAlertsSupported() {
  return (
    canUseDom() &&
    "Notification" in window &&
    "serviceWorker" in navigator
  );
}

export function phoneAlertsEnabled() {
  return (
    phoneAlertsSupported() &&
    Notification.permission === "granted" &&
    localStorage.getItem(ENABLED_KEY) === "1"
  );
}

export function getPhoneAlertStatus() {
  if (!phoneAlertsSupported()) {
    return {
      supported: false,
      permission: "unsupported",
      enabled: false,
      installed: isAdminAppInstalled(),
    };
  }

  return {
    supported: true,
    permission: Notification.permission,
    enabled: phoneAlertsEnabled(),
    installed: isAdminAppInstalled(),
  };
}

export function isAdminAppInstalled() {
  if (!canUseDom()) return false;

  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export function getDeferredInstallPrompt() {
  return deferredInstallPrompt;
}

export function bindInstallPromptListener(onChange) {
  if (!canUseDom() || installListenerBound) return () => {};

  installListenerBound = true;

  const handlePrompt = (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    onChange?.(event);
  };

  const handleInstalled = () => {
    deferredInstallPrompt = null;
    onChange?.(null);
  };

  window.addEventListener("beforeinstallprompt", handlePrompt);
  window.addEventListener("appinstalled", handleInstalled);

  return () => {
    window.removeEventListener("beforeinstallprompt", handlePrompt);
    window.removeEventListener("appinstalled", handleInstalled);
    installListenerBound = false;
  };
}

export async function promptAdminInstall() {
  if (!deferredInstallPrompt) return false;

  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  return choice?.outcome === "accepted";
}

function upsertLink(rel, href, extra = {}) {
  let link = document.querySelector(`link[rel="${rel}"][data-admin-app="true"]`);

  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    link.dataset.adminApp = "true";
    document.head.appendChild(link);
  }

  link.href = href;
  Object.entries(extra).forEach(([key, value]) => {
    link.setAttribute(key, value);
  });
}

function upsertMeta(name, content) {
  let meta = document.querySelector(`meta[name="${name}"][data-admin-app="true"]`);

  if (!meta) {
    meta = document.createElement("meta");
    meta.name = name;
    meta.dataset.adminApp = "true";
    document.head.appendChild(meta);
  }

  meta.content = content;
}

export async function registerAdminApp() {
  if (!canUseDom()) return null;

  upsertLink("manifest", "/admin.webmanifest");
  upsertLink("apple-touch-icon", "/icons/admin-192.png");
  upsertMeta("theme-color", "#171A18");
  upsertMeta("apple-mobile-web-app-capable", "yes");
  upsertMeta("apple-mobile-web-app-title", "KIRANARK");
  upsertMeta("apple-mobile-web-app-status-bar-style", "black-translucent");
  upsertMeta("mobile-web-app-capable", "yes");

  if (!("serviceWorker" in navigator)) return null;

  const registration = await navigator.serviceWorker.register("/admin-sw.js", {
    scope: "/admin",
  });

  await navigator.serviceWorker.ready;
  return registration;
}

async function registerPeriodicReminderCheck(registration) {
  try {
    if (registration?.periodicSync) {
      await registration.periodicSync.register("studio-reminders", {
        minInterval: 12 * 60 * 60 * 1000,
      });
    }
  } catch (error) {
    console.warn("Periodic reminder check is not available:", error);
  }
}

export async function enablePhoneAlerts() {
  if (!phoneAlertsSupported()) {
    throw new Error("This phone browser cannot show studio notifications.");
  }

  const registration = await registerAdminApp();
  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked. Allow them in the phone settings for this app, then try again."
        : "Notification permission was not granted.",
    );
  }

  localStorage.setItem(ENABLED_KEY, "1");
  await registerPeriodicReminderCheck(registration);
  window.dispatchEvent(new Event("kiranark-phone-alerts"));

  await showStudioNotification({
    title: "Studio alerts are on",
    body: "You will be notified about new enquiries, bookings, and due reminders.",
    url: "/admin/notifications",
    tag: "studio-alerts-enabled",
  });

  return getPhoneAlertStatus();
}

export async function showStudioNotification({
  title,
  body,
  url = "/admin/notifications",
  tag,
}) {
  if (!phoneAlertsSupported() || Notification.permission !== "granted") {
    return false;
  }

  const options = {
    body,
    tag,
    icon: "/icons/admin-192.png",
    badge: "/icons/admin-192.png",
    renotify: Boolean(tag),
    data: { url },
  };

  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, options);
    return true;
  } catch (error) {
    console.warn("Service worker notification failed:", error);
    new Notification(title, options);
    return true;
  }
}

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  if (!value) return null;

  if (value?.toDate) {
    const date = value.toDate();
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string") {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayDifference(date, today) {
  return Math.round((startOfDay(date).getTime() - today.getTime()) / DAY);
}

function readRemindedMap() {
  try {
    return JSON.parse(localStorage.getItem(REMINDED_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeRemindedMap(map) {
  localStorage.setItem(REMINDED_KEY, JSON.stringify(map));
}

function alreadyRemindedToday(id, todayKey) {
  return readRemindedMap()[id] === todayKey;
}

function markRemindedToday(ids, todayKey) {
  const map = readRemindedMap();
  ids.forEach((id) => {
    map[id] = todayKey;
  });
  writeRemindedMap(map);
}

function mapDocs(snapshot) {
  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
}

async function loadLimited(name, orderField) {
  try {
    const snapshot = await getDocs(
      query(collection(db, name), orderBy(orderField, "desc"), limit(QUERY_LIMIT)),
    );
    return mapDocs(snapshot);
  } catch (error) {
    console.warn(`Reminder ${name} ordered load failed:`, error);
    const snapshot = await getDocs(query(collection(db, name), limit(QUERY_LIMIT)));
    return mapDocs(snapshot);
  }
}

export async function checkStudioReminders({ forceSummary = false } = {}) {
  if (!phoneAlertsEnabled()) return [];

  const today = startOfDay(new Date());
  const todayKey = getDateKey(today);
  const endDate = new Date(today.getTime() + UPCOMING_DAYS * DAY);

  const [enquiries, bookings, invoices, tasks, actions] = await Promise.all([
    loadLimited("enquiries", "createdAt"),
    loadLimited("bookings", "eventDate"),
    loadLimited("invoices", "invoiceDate"),
    loadLimited("tasks", "dueDate"),
    getDocs(query(collection(db, "reminderActions"), limit(QUERY_LIMIT))).then(mapDocs),
  ]);

  const actionMap = new Map(actions.map((item) => [item.id, item]));
  const dueItems = [];

  enquiries.forEach((enquiry) => {
    const status = String(enquiry.status || "").toLowerCase();
    if (["converted", "lost"].includes(status)) return;

    const date = parseDate(enquiry.followUpDate);
    if (!date || startOfDay(date) > endDate) return;

    dueItems.push({
      id: `enquiry-${enquiry.id}`,
      title: `Follow up with ${enquiry.name || enquiry.clientName || "enquiry"}`,
      body: enquiry.eventType || enquiry.phone || "Follow-up is due",
      url: "/admin/follow-ups",
    });
  });

  bookings.forEach((booking) => {
    const status = String(booking.bookingStatus || "").toLowerCase();
    if (["cancelled", "completed"].includes(status)) return;

    const date = parseDate(booking.eventDate);
    if (!date) return;

    const difference = dayDifference(date, today);
    if (difference < 0 || difference > UPCOMING_DAYS) return;

    dueItems.push({
      id: `booking-${booking.id}`,
      title: `${booking.eventType || "Event"} with ${booking.clientName || "client"}`,
      body:
        difference === 0
          ? "This booking is today."
          : difference === 1
            ? "This booking is tomorrow."
            : `This booking is in ${difference} days.`,
      url: "/admin/calendar",
    });
  });

  invoices.forEach((invoice) => {
    const status = String(invoice.invoiceStatus || "").toLowerCase();
    if (["draft", "paid", "cancelled"].includes(status)) return;

    const balance = Number(
      invoice.balanceAmount ??
        Math.max(0, Number(invoice.totalAmount || 0) - Number(invoice.paidAmount || 0)),
    );
    if (!Number.isFinite(balance) || balance <= 0.009) return;

    const date = parseDate(invoice.dueDate);
    if (!date || startOfDay(date) > endDate) return;

    dueItems.push({
      id: `invoice-${invoice.id}`,
      title: `Invoice ${invoice.invoiceNumber || ""} due`.trim(),
      body: `${invoice.clientName || "Client"} has an outstanding balance.`,
      url: "/admin/invoices",
    });
  });

  tasks.forEach((task) => {
    if (String(task.status || "").toLowerCase() === "completed") return;

    const date = parseDate(task.dueDate);
    if (!date || startOfDay(date) > endDate) return;

    dueItems.push({
      id: `task-${task.id}`,
      title: task.title || "Studio task due",
      body: task.assignee ? `Assigned to ${task.assignee}` : "A studio task is due.",
      url: "/admin/tasks",
    });
  });

  const activeItems = dueItems.filter((item) => {
    const action = actionMap.get(item.id);
    if (action?.status === "completed") return false;
    if (action?.snoozedUntil && action.snoozedUntil > todayKey) return false;
    return forceSummary || !alreadyRemindedToday(item.id, todayKey);
  });

  if (activeItems.length === 0) return [];

  if (activeItems.length === 1) {
    const item = activeItems[0];
    await showStudioNotification({
      title: item.title,
      body: item.body,
      url: item.url,
      tag: item.id,
    });
  } else {
    await showStudioNotification({
      title: `${activeItems.length} studio reminders`,
      body: activeItems
        .slice(0, 3)
        .map((item) => item.title)
        .join(" · "),
      url: "/admin/notifications",
      tag: `studio-reminders-${todayKey}`,
    });
  }

  markRemindedToday(
    activeItems.map((item) => item.id),
    todayKey,
  );

  return activeItems;
}

export function watchLiveStudioAlerts() {
  if (!phoneAlertsEnabled()) return () => {};

  let enquiryReady = false;
  let bookingReady = false;

  const enquiryQuery = query(
    collection(db, "enquiries"),
    orderBy("createdAt", "desc"),
    limit(LIVE_LIMIT),
  );

  const bookingQuery = query(
    collection(db, "bookings"),
    orderBy("createdAt", "desc"),
    limit(LIVE_LIMIT),
  );

  const unsubscribeEnquiries = onSnapshot(
    enquiryQuery,
    (snapshot) => {
      if (!enquiryReady) {
        enquiryReady = true;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type !== "added") return;

        const enquiry = change.doc.data();
        const name = enquiry.name || enquiry.clientName || "a client";

        showStudioNotification({
          title: "New enquiry",
          body: `${name}${enquiry.eventType ? ` · ${enquiry.eventType}` : ""}`,
          url: "/admin/enquiries",
          tag: `enquiry-${change.doc.id}`,
        });
      });
    },
    (error) => {
      console.error("Enquiry alert listener failed:", error);
    },
  );

  const unsubscribeBookings = onSnapshot(
    bookingQuery,
    (snapshot) => {
      if (!bookingReady) {
        bookingReady = true;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type !== "added") return;

        const booking = change.doc.data();
        showStudioNotification({
          title: "New booking",
          body: `${booking.clientName || "Client"}${
            booking.eventType ? ` · ${booking.eventType}` : ""
          }`,
          url: "/admin/bookings",
          tag: `booking-new-${change.doc.id}`,
        });
      });
    },
    (error) => {
      console.error("Booking alert listener failed:", error);
    },
  );

  return () => {
    unsubscribeEnquiries();
    unsubscribeBookings();
  };
}
