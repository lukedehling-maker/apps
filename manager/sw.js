// Push-Nachrichten (Firebase Cloud Messaging)
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyB3Lra216VODuay4QFH0Lq4oUqaWBddQKk",
  projectId: "mein-manager",
  messagingSenderId: "208836771847",
  appId: "1:208836771847:web:f5887f2f5f11c237beaaa2"
});
firebase.messaging().onBackgroundMessage(n => {
  if (n.notification) return; // zeigt Firebase selbst an
  const d = n.data || {};
  return self.registration.showNotification(d.titel || "Mein Manager", {
    body: d.text || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: d.titel, renotify: true
  });
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(fenster => {
    const offen = fenster.find(f => f.url.startsWith(self.registration.scope));
    return offen ? offen.focus() : clients.openWindow("./");
  }));
});

// Hält die App-Hülle offline verfügbar. Die Daten kommen weiterhin live aus Apps Script.
const CACHE = "manager-v5";
const FILES = ["./", "./index.html", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
