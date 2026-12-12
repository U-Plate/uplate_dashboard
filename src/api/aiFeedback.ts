import { api } from "./client";
import { API_BASE_URL, SCHOOL } from "../config";
import { getAdminKey } from "../utils/adminKey";

/**
 * Beta testers' reports on the app's premium AI features, sent from the meal
 * screen's "Something look off? Tell us" button. Temporary, like the button.
 * Served by uplate_backend/premium/aiFeedback.ts.
 */

export type AiFeedbackKind = "plateScan" | "mealSuggestion";

/** One food in the meal, as the app's `Food.toMap()` writes it. */
export type AiFeedbackFood = {
  id?: string;
  name?: string;
  /** Servings. */
  quantity?: number;
  servingSize?: string | null;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
};

/** The meal the AI produced, as the app's `Meal.toMap()` writes it. */
export type AiFeedbackMeal = {
  name?: string;
  diningHall?: string;
  mealTime?: string | null;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  foods?: AiFeedbackFood[];
  [key: string]: unknown;
};

export type AiFeedbackReport = {
  id: string;
  uid: string;
  username: string | null;
  name: string | null;
  kind: AiFeedbackKind;
  /** The scan id, or `<suggestionId>:<planIndex>`. */
  refId: string | null;
  whatsWrong: string;
  expected: string;
  meal: AiFeedbackMeal | null;
  hasPhoto: boolean;
  /** Epoch millis. */
  createdAt: number;
};

type Envelope<T> = { status: boolean; result: T };

export const aiFeedbackApi = {
  /** GET /:school/premium/admin/aiFeedback — newest 500, newest first. */
  getAll: async (): Promise<AiFeedbackReport[]> => {
    const data = await api.get<Envelope<{ reports: AiFeedbackReport[] }>>(
      `/${SCHOOL}/premium/admin/aiFeedback?key=${encodeURIComponent(getAdminKey())}`,
      { cache: "no-store" },
    );
    return data.result.reports;
  },

  /** For an <img src>: the scanned photo behind a Plate Scan report. */
  photoUrl: (id: string): string =>
    `${API_BASE_URL}/${SCHOOL}/premium/admin/aiFeedback/${encodeURIComponent(id)}/photo?key=${encodeURIComponent(getAdminKey())}`,
};
