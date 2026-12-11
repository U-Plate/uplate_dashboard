import { api } from "./client";
import { SCHOOL } from "../config";
import { getAdminKey } from "../utils/adminKey";

export interface BroadcastResult {
  status?: boolean;
  /** Number of recipients the server reports, when available. */
  sent?: number;
}

export type PushAudience = "school" | "all";

export interface PushBroadcastResult {
  status: boolean;
  audience: PushAudience;
  /** Devices (production) or developer accounts (beta) the push was sent to. */
  sent: number;
  /** True on beta, where only CAMPUS_PUSH_DEVELOPER_USERNAMES receive pushes. */
  developersOnly: boolean;
}

export const broadcastApi = {
  /**
   * POST /:school/email/send?key=... — body: { subject, body, emails? }
   *
   * `body` is HTML produced by the broadcast rich-text editor; the backend
   * sanitizes and normalizes it into email-client-safe markup before sending.
   *
   * When `emails` is omitted (or empty), the email goes to every subscribed
   * user for the school. When provided, it is sent only to those addresses.
   */
  send: (subject: string, body: string, emails?: string[]) =>
    api.post<BroadcastResult>(
      `/${SCHOOL}/email/send?key=${getAdminKey()}`,
      {
        subject,
        body,
        ...(emails && emails.length ? { emails } : {}),
      },
    ),

  /**
   * POST /:school/notifications/send?key=... — body: { title, body, audience }
   *
   * Sends a push notification to every user at SCHOOL ("school") or at every
   * school ("all") who has notifications on. Tapping it opens the app.
   */
  sendPush: (title: string, body: string, audience: PushAudience) =>
    api.post<PushBroadcastResult>(
      `/${SCHOOL}/notifications/send?key=${encodeURIComponent(getAdminKey())}`,
      { title, body, audience },
    ),
};
