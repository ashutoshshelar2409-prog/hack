"use client";

import { useCallback, useEffect, useState } from "react";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import {
  AnnouncementItem,
  ApiErrorEnvelope,
  APP_CONFIG,
  listMyNotifications,
  listPublicAnnouncements,
  markNotificationRead,
  NotificationItem,
} from "@/lib/api";

function PersonalNotificationsPanel({ token }: { token: string }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listMyNotifications(token));
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleMarkRead(id: string) {
    try {
      await markNotificationRead(token, id);
      await load();
    } catch {
      // Ignore
    }
  }

  return (
    <section aria-labelledby="my-notif-heading" style={{ marginTop: "2rem" }}>
      <h2 id="my-notif-heading">Your Alerts &amp; Notifications</h2>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <p role="status">Loading notifications...</p>
      ) : items.length === 0 ? (
        <p className="form-hint">No notifications yet.</p>
      ) : (
        <div className="card-grid">
          {items.map((n) => (
            <article key={n.id} className="card">
              <div style={{ display: "flex", gap: "0.4rem", marginBottom: "0.4rem" }}>
                <span className={`badge ${n.is_read ? "" : "badge-danger"}`}>
                  {n.is_read ? "Read" : "Unread"}
                </span>
                <span className="badge">{n.notification_type}</span>
              </div>
              <h3 style={{ margin: "0.25rem 0" }}>{n.title}</h3>
              <p>{n.body}</p>
              <p className="form-hint">{new Date(n.created_at).toLocaleString()}</p>
              {!n.is_read && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ marginTop: "0.5rem" }}
                  onClick={() => handleMarkRead(n.id)}
                >
                  Mark as Read
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function NotificationsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);

  useEffect(() => {
    listPublicAnnouncements()
      .then(setAnnouncements)
      .catch(() => setAnnouncements([]));
  }, []);

  return (
    <section aria-labelledby="notif-page-heading">
      <h1 id="notif-page-heading">Public Announcements &amp; Alerts</h1>

      <section aria-labelledby="ann-heading" style={{ marginTop: "1rem" }}>
        <h2 id="ann-heading">Official Public Announcements</h2>
        {announcements.length === 0 ? (
          <p className="form-hint">No active public announcements.</p>
        ) : (
          <div className="card-grid">
            {announcements.map((a) => (
              <article key={a.id} className="card">
                <div style={{ display: "flex", gap: "0.4rem", marginBottom: "0.4rem" }}>
                  <span className="badge badge-warn">{a.severity}</span>
                  {a.is_demo && <span className="badge">Sample Data</span>}
                </div>
                <h3 style={{ margin: "0.25rem 0" }}>{a.title}</h3>
                <p>{a.body}</p>
                <p className="form-hint">Published {new Date(a.published_at).toLocaleString()}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {APP_CONFIG.clerkConfigured && (
        <ResponderAuthGate>{(token) => <PersonalNotificationsPanel token={token} />}</ResponderAuthGate>
      )}
    </section>
  );
}
