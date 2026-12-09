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

export async function fetchApi<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${APP_CONFIG.apiBaseUrl}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let errorBody: ApiErrorEnvelope = {
      code: `HTTP_${response.status}`,
      message: "Request failed. Please try again.",
    };
    try {
      errorBody = (await response.json()) as ApiErrorEnvelope;
    } catch {
      // Keep fallback envelope
    }
    throw errorBody;
  }

  return (await response.json()) as T;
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

export const RESOURCE_TYPE_DISPLAY: Record<string, { label: string; icon: string }> = {
  AMBULANCE: { label: "Ambulance", icon: "🚑" },
  FIRE_TRUCK: { label: "Fire Truck", icon: "🚒" },
  RESCUE_TEAM: { label: "Rescue Team", icon: "🦺" },
  OTHER: { label: "Other Resource", icon: "🧰" },
};

export const AVAILABILITY_DISPLAY: Record<string, { label: string; icon: string; tone: string }> = {
  AVAILABLE: { label: "Available", icon: "✔", tone: "success" },
  ASSIGNED: { label: "Assigned", icon: "▶", tone: "warn" },
  UNAVAILABLE: { label: "Unavailable", icon: "✕", tone: "danger" },
  MAINTENANCE: { label: "Maintenance", icon: "⚙", tone: "neutral" },
};

export interface ResourceItem {
  id: string;
  name: string;
  resource_type: string;
  availability_status: string;
  location_text: string;
  crew_size: number | null;
  is_demo: boolean;
  updated_at: string;
}

export interface AssignmentItem {
  id: string;
  incident_id: string;
  resource_id: string;
  resource_name: string | null;
  resource_type: string | null;
  assigned_by: string | null;
  assignment_status: string;
  notes: string | null;
  eta_text: string | null;
  assigned_at: string;
  completed_at: string | null;
}

export async function listResources(
  token: string,
  params?: { resource_type?: string; availability?: string }
): Promise<ResourceItem[]> {
  const qs = new URLSearchParams();
  if (params?.resource_type) qs.set("resource_type", params.resource_type);
  if (params?.availability) qs.set("availability", params.availability);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  return fetchApi<ResourceItem[]>(`/api/v1/resources${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function listIncidentAssignments(
  token: string,
  incidentId: string
): Promise<AssignmentItem[]> {
  return fetchApi<AssignmentItem[]>(
    `/api/v1/responder/incidents/${encodeURIComponent(incidentId)}/assignments`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
}

export async function assignResourceToIncident(
  token: string,
  incidentId: string,
  payload: { resource_id: string; notes?: string }
): Promise<AssignmentItem> {
  return fetchApi<AssignmentItem>(
    `/api/v1/responder/incidents/${encodeURIComponent(incidentId)}/assignments`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }
  );
}

export async function updateAssignmentStatus(
  token: string,
  assignmentId: string,
  assignmentStatus: string
): Promise<AssignmentItem> {
  return fetchApi<AssignmentItem>(
    `/api/v1/assignments/${encodeURIComponent(assignmentId)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assignment_status: assignmentStatus }),
    }
  );
}

export interface ShelterItem {
  id: string;
  name: string;
  address: string;
  capacity: number | null;
  facilities: string;
  facility_tags: string[];
  contact_name: string | null;
  contact_phone: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  accessibility_notes: string | null;
  opening_hours_text: string | null;
  is_active: boolean;
  is_demo: boolean;
  updated_at: string;
  approx_distance_km: number | null;
}

export interface SafetyGuidanceItem {
  id: string;
  disaster_type: string;
  title: string;
  evacuation_instructions: string;
  safety_guidelines: string;
  emergency_contacts: string;
  language: string;
  source_reference: string | null;
  reviewed_at: string | null;
  is_demo: boolean;
}

export interface EmergencyContactItem {
  id: string;
  label: string;
  phone: string;
  category: string;
  region: string;
  verified_by: string | null;
  verified_at: string | null;
  is_demo: boolean;
}

export async function listShelters(params?: {
  facility?: string;
  near_lat?: number;
  near_lng?: number;
}): Promise<ShelterItem[]> {
  const qs = new URLSearchParams();
  if (params?.facility) qs.set("facility", params.facility);
  if (params?.near_lat !== undefined && params?.near_lng !== undefined) {
    qs.set("near_lat", String(params.near_lat));
    qs.set("near_lng", String(params.near_lng));
  }
  const query = qs.toString() ? `?${qs.toString()}` : "";
  return fetchApi<ShelterItem[]>(`/api/v1/shelters${query}`, { cache: "no-store" });
}

export async function getShelter(shelterId: string): Promise<ShelterItem> {
  return fetchApi<ShelterItem>(`/api/v1/shelters/${encodeURIComponent(shelterId)}`, {
    cache: "no-store",
  });
}

export async function listSafetyGuidance(disasterType?: string): Promise<SafetyGuidanceItem[]> {
  const qs = new URLSearchParams();
  if (disasterType) qs.set("disaster_type", disasterType);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  return fetchApi<SafetyGuidanceItem[]>(`/api/v1/safety-guidance${query}`, {
    cache: "no-store",
  });
}

export async function listEmergencyContacts(): Promise<EmergencyContactItem[]> {
  return fetchApi<EmergencyContactItem[]>("/api/v1/emergency-contacts", {
    cache: "no-store",
  });
}

export interface GeocodeResult {
  display_name: string;
  lat: number;
  lng: number;
}

export interface MapMarkerResponse {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  category: string;
  priority: string | null;
  status: string | null;
}

export interface NotificationItem {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  severity: string;
  published_at: string;
  is_demo: boolean;
}

export interface AnalyticsSummary {
  total_incidents: number;
  active_incidents: number;
  resolved_or_closed_incidents: number;
  by_type: Record<string, number>;
  by_priority: Record<string, number>;
  by_status: Record<string, number>;
  resources_by_availability: Record<string, number>;
  includes_demo_data: boolean;
}

export async function searchGeoAddress(q: string): Promise<GeocodeResult[]> {
  return fetchApi<GeocodeResult[]>(`/api/v1/geo/search?q=${encodeURIComponent(q)}`);
}

export async function reverseGeoLocation(lat: number, lng: number): Promise<GeocodeResult | null> {
  return fetchApi<GeocodeResult | null>(`/api/v1/geo/reverse?lat=${lat}&lng=${lng}`);
}

export async function listMapShelters(): Promise<MapMarkerResponse[]> {
  return fetchApi<MapMarkerResponse[]>("/api/v1/map/shelters", { cache: "no-store" });
}

export async function listResponderMapIncidents(token: string): Promise<MapMarkerResponse[]> {
  return fetchApi<MapMarkerResponse[]>("/api/v1/responder/map/incidents", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function listMyNotifications(token: string): Promise<NotificationItem[]> {
  return fetchApi<NotificationItem[]>("/api/v1/notifications", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function markNotificationRead(
  token: string,
  notificationId: string
): Promise<NotificationItem> {
  return fetchApi<NotificationItem>(
    `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}

export async function listPublicAnnouncements(): Promise<AnnouncementItem[]> {
  return fetchApi<AnnouncementItem[]>("/api/v1/announcements", { cache: "no-store" });
}

export async function getAdminAnalyticsSummary(
  token: string,
  adminKey: string,
  includeDemo = false
): Promise<AnalyticsSummary> {
  return fetchApi<AnalyticsSummary>(
    `/api/v1/admin/analytics/summary?include_demo=${includeDemo}`,
    {
      headers: { Authorization: `Bearer ${token}`, "X-Admin-Key": adminKey },
      cache: "no-store",
    }
  );
}

export interface AiSuggestionItem {
  id: string;
  incident_id: string;
  feature: string;
  output: Record<string, unknown>;
  confidence: number | null;
  model_version: string;
  status: string;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ResourceRecommendationsResponse {
  recommendations: Array<{
    resource_id: string;
    name: string;
    resource_type: string;
    score: number;
    reasons: string[];
    caveats: string[];
  }>;
  coverage_warning: string | null;
  model_version: string;
}

export interface HotspotsResponse {
  clusters: Array<{
    cell_id: string;
    center_lat: number;
    center_lng: number;
    incident_count: number;
    dominant_type: string;
    incident_references: string[];
  }>;
  heat_points: Array<[number, number, number]>;
  k_threshold: number;
  method: string;
}

export interface ShelterRecommendationsResponse {
  recommendations: Array<{
    shelter_id: string;
    name: string;
    address: string;
    status: string;
    distance_km: number | null;
    distance_basis: string;
    score: number;
    reasons: string[];
    warnings: string[];
    is_demo: boolean;
  }>;
  excluded_count: number;
  model_version: string;
}

export async function getIncidentAiSuggestions(
  token: string,
  incidentId: string
): Promise<AiSuggestionItem[]> {
  return fetchApi<AiSuggestionItem[]>(
    `/api/v1/responder/incidents/${encodeURIComponent(incidentId)}/ai-suggestions`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
}

export async function decideAiSuggestion(
  token: string,
  suggestionId: string,
  decision: "ACCEPTED" | "OVERRIDDEN" | "DISMISS" | "DISMISSED",
  finalValue?: string
): Promise<AiSuggestionItem> {
  const normalized = decision === "DISMISS" ? "DISMISSED" : decision;
  return fetchApi<AiSuggestionItem>(
    `/api/v1/responder/ai-suggestions/${encodeURIComponent(suggestionId)}/decision`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ decision: normalized, final_value: finalValue }),
    }
  );
}

export async function getResourceRecommendations(
  token: string,
  incidentId: string
): Promise<ResourceRecommendationsResponse> {
  return fetchApi<ResourceRecommendationsResponse>(
    `/api/v1/responder/incidents/${encodeURIComponent(incidentId)}/resource-recommendations`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
}

export async function getResponderHotspots(
  token: string,
  kThreshold = 2,
  includeDemo = false
): Promise<HotspotsResponse> {
  return fetchApi<HotspotsResponse>(
    `/api/v1/responder/analytics/hotspots?k_threshold=${kThreshold}&include_demo=${includeDemo}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
}

export async function getSmartShelterRecommendations(
  lat: number,
  lng: number,
  needs?: string
): Promise<ShelterRecommendationsResponse> {
  const qs = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  if (needs) qs.set("needs", needs);
  return fetchApi<ShelterRecommendationsResponse>(`/api/v1/shelters/recommend?${qs.toString()}`, {
    cache: "no-store",
  });
}

export interface PublicFeedIncidentItem {
  reference: string;
  incident_type: string;
  description: string;
  location_text: string;
  priority: string;
  status: string;
  is_demo: boolean;
  created_at: string;
  real_votes: number;
  fake_votes: number;
}

export interface VoteResponse {
  reference: string;
  real_votes: number;
  fake_votes: number;
  user_vote: "REAL" | "FAKE";
}

export async function listPublicIncidentFeed(): Promise<PublicFeedIncidentItem[]> {
  return fetchApi<PublicFeedIncidentItem[]>("/api/v1/incidents/public-feed", {
    cache: "no-store",
  });
}

export async function voteOnIncident(
  reference: string,
  vote: "REAL" | "FAKE",
  voterKey: string,
  token?: string | null
): Promise<VoteResponse> {
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return fetchApi<VoteResponse>(
    `/api/v1/incidents/${encodeURIComponent(reference)}/vote`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ vote, voter_key: voterKey }),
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
      message: response.status === 404 ? "Incident not found." : "Could not load the incident. Try again shortly.",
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
