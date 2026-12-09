"""Controlled domain enums for CrisisSafe."""

from enum import StrEnum


class UserRole(StrEnum):
    CITIZEN = "CITIZEN"
    RESPONDER = "RESPONDER"
    ADMIN = "ADMIN"


class IncidentType(StrEnum):
    ACCIDENT = "ACCIDENT"
    FIRE = "FIRE"
    FLOOD = "FLOOD"
    MEDICAL = "MEDICAL"
    OTHER = "OTHER"


class IncidentPriority(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class IncidentStatus(StrEnum):
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"


class LocationSource(StrEnum):
    GPS = "GPS"
    MAP_PIN = "MAP_PIN"
    ADDRESS = "ADDRESS"
    TEXT = "TEXT"


class ResourceType(StrEnum):
    AMBULANCE = "AMBULANCE"
    FIRE_TRUCK = "FIRE_TRUCK"
    RESCUE_TEAM = "RESCUE_TEAM"
    OTHER = "OTHER"


class ResourceAvailability(StrEnum):
    AVAILABLE = "AVAILABLE"
    ASSIGNED = "ASSIGNED"
    UNAVAILABLE = "UNAVAILABLE"
    MAINTENANCE = "MAINTENANCE"


class AssignmentStatus(StrEnum):
    ASSIGNED = "ASSIGNED"
    EN_ROUTE = "EN_ROUTE"
    ON_SCENE = "ON_SCENE"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
