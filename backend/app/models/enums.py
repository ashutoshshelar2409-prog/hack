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
