/**
 * Shared frontend configuration, domain types, and backend API client helpers.
 */

export const APP_CONFIG = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
  emergencyNumber: process.env.NEXT_PUBLIC_EMERGENCY_NUMBER || "112",
  clerkConfigured: Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.includes("replace_me")
  ),
} as const;

export type IncidentType = "ACCIDENT" | "FIRE" | "FLOOD" | "MEDICAL" | "OTHER";

export interface IncidentEventPublic {
  event_type: string;
  from_value: string | null;
  to_value: string | null;
  created_at: string;
}

export interface IncidentPublic {
  reference: string;
  incident_type: IncidentType | string;
  description: string;
  location_text: string;
  location_source: string;
  priority: string;
  status: string;
  has_attachment: boolean;
  created_at: string;
  updated_at: string;
  events: IncidentEventPublic[];
}

export interface ApiErrorEnvelope {
  code: string;
  message: string;
  field_errors?: Array<{ field: string; message: string }>;
}

export const STATUS_DISPLAY: Record<string, { label: string; icon: string; tone: string }> = {
  SUBMITTED: { label: "Submitted", icon: "●", tone: "neutral" },
  UNDER_REVIEW: { label: "Under Review", icon: "◐", tone: "info" },
  ACKNOWLEDGED: { label: "Acknowledged", icon: "✓", tone: "info" },
  IN_PROGRESS: { label: "In Progress", icon: "▶", tone: "warn" },
  RESOLVED: { label: "Resolved", icon: "✔", tone: "success" },
  CLOSED: { label: "Closed", icon: "■", tone: "neutral" },
};

export async function submitIncident(
  formData: FormData,
  token?: string | null
): Promise<IncidentPublic> {
  const headers: HeadersInit = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${APP_CONFIG.apiBaseUrl}/api/v1/incidents`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    let errorBody: ApiErrorEnvelope = {
      code: `HTTP_${response.status}`,
      message: "Could not submit incident. Please check your entries and try again.",
    };
    try {
      errorBody = (await response.json()) as ApiErrorEnvelope;
    } catch {
      // Keep fallback envelope
    }
    throw errorBody;
  }

  return (await response.json()) as IncidentPublic;
}

export async function trackIncident(reference: string): Promise<IncidentPublic> {
  const cleanRef = encodeURIComponent(reference.trim().toUpperCase());
  const response = await fetch(`${APP_CONFIG.apiBaseUrl}/api/v1/incidents/${cleanRef}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    let errorBody: ApiErrorEnvelope = {
      code: `HTTP_${response.status}`,
      message: "Incident not found.",
    };
    try {
      errorBody = (await response.json()) as ApiErrorEnvelope;
    } catch {
      // Keep fallback envelope
    }
    throw errorBody;
  }

  return (await response.json()) as IncidentPublic;
}
