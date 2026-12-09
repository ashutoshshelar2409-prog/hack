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

export const PRIORITY_DISPLAY: Record<string, { label: string; icon: string; tone: string }> = {
  LOW: { label: "Low", icon: "▽", tone: "neutral" },
  MEDIUM: { label: "Medium", icon: "◆", tone: "info" },
  HIGH: { label: "High", icon: "▲", tone: "warn" },
  CRITICAL: { label: "Critical", icon: "⚠", tone: "danger" },
};

export const ALLOWED_NEXT_STATUSES: Record<string, string[]> = {
  SUBMITTED: ["UNDER_REVIEW", "ACKNOWLEDGED"],
  UNDER_REVIEW: ["ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED"],
  ACKNOWLEDGED: ["IN_PROGRESS", "RESOLVED"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
};

export interface IncidentEventDetail extends IncidentEventPublic {
  id: string;
  actor_id: string | null;
  public_visible: boolean;
}

export interface IncidentResponder {
  id: string;
  reference: string;
  incident_type: string;
  description: string;
  location_text: string;
  latitude: number | null;
  longitude: number | null;
  location_accuracy_m: number | null;
  location_source: string;
  priority: string;
  status: string;
  reviewed_by: string | null;
  version: number;
  has_attachment: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  events: IncidentEventDetail[];
}

export interface ResponderQueueResponse {
  items: IncidentResponder[];
  total: number;
  page: number;
  page_size: number;
}

export async function listResponderIncidents(
  token: string,
  params: { status?: string; priority?: string; q?: string; page?: number }
): Promise<ResponderQueueResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.priority) qs.set("priority", params.priority);
  if (params.q) qs.set("q", params.q);
  if (params.page) qs.set("page", String(params.page));

  return fetchApi<ResponderQueueResponse>(`/api/v1/responder/incidents?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function getResponderIncident(
  token: string,
  incidentId: string
): Promise<IncidentResponder> {
  return fetchApi<IncidentResponder>(
    `/api/v1/responder/incidents/${encodeURIComponent(incidentId)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
}

export async function updateResponderIncident(
  token: string,
  incidentId: string,
  payload: { priority?: string; status?: string; version: number }
): Promise<IncidentResponder> {
  return fetchApi<IncidentResponder>(
    `/api/v1/responder/incidents/${encodeURIComponent(incidentId)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }
  );
}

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
