"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "@/lib/actions/notification-actions";

// Marks everything read as soon as the page is actually viewed, rather than
// the instant the notification arrives — so the unread badge stays accurate
// until the user looks.
export function MarkNotificationsRead() {
  useEffect(() => {
    void markNotificationsRead();
  }, []);
  return null;
}
