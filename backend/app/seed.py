"""Seed clearly labelled sample data for local development and demonstrations."""

import asyncio
import uuid

from sqlalchemy import select

from app.core.database import get_engine
from app.models.enums import ResourceAvailability, ResourceType
from app.models.resource import Resource
from app.models.safety import EmergencyContact, SafetyGuidance, Shelter


async def seed_demo_data() -> None:
    """Insert sample resources, shelters, guidance, and contacts marked is_demo=True."""
    engine = get_engine()
    if engine is None:
        print("DATABASE_URL is not configured. Skipping seed.")
        return

    from app.core.database import _session_factory

    if _session_factory is None:
        return

    demo_resources = [
        {
            "name": "Sample Ambulance A-1 (Demo)",
            "resource_type": ResourceType.AMBULANCE.value,
            "location_text": "Sample Station North",
            "crew_size": 3,
        },
        {
            "name": "Sample Fire Truck F-1 (Demo)",
            "resource_type": ResourceType.FIRE_TRUCK.value,
            "location_text": "Sample Fire Depot Central",
            "crew_size": 5,
        },
        {
            "name": "Sample Rescue Team R-1 (Demo)",
            "resource_type": ResourceType.RESCUE_TEAM.value,
            "location_text": "Sample Civil Defense Hub",
            "crew_size": 6,
        },
    ]

    demo_shelters = [
        {
            "name": "Sample Community Hall Shelter (Demo)",
            "address": "100 Sample Civic Center Rd (Demo Address)",
            "capacity": 150,
            "facilities": "Drinking water, basic first aid, backup power, wheelchair ramp",
            "facility_tags": "water,medical,power,wheelchair",
            "contact_name": "Demo Shelter Coordinator",
            "contact_phone": "000-0100 (Sample)",
            "latitude": 28.6139,
            "longitude": 77.2090,
            "accessibility_notes": "Step-free ground floor entrance.",
            "opening_hours_text": "24/7 during active alerts (Sample)",
        },
        {
            "name": "Sample High School Gymnasium (Demo)",
            "address": "250 Sample North Ave (Demo Address)",
            "capacity": 300,
            "facilities": "Water, food distribution, toilets, family area",
            "facility_tags": "water,food,toilets",
            "contact_name": "Demo Facility Desk",
            "contact_phone": "000-0200 (Sample)",
            "latitude": 28.6304,
            "longitude": 77.2177,
            "accessibility_notes": "Accessible restrooms available.",
            "opening_hours_text": "Open during emergency activation (Sample)",
        },
    ]

    demo_guidance = [
        {
            "disaster_type": "FLOOD",
            "title": "Flood Evacuation & Safety (Sample Guidance)",
            "evacuation_instructions": (
                "1. Move to higher ground immediately if water is rising.\n"
                "2. Do not walk or drive through moving floodwater.\n"
                "3. Follow official local evacuation routes."
            ),
            "safety_guidelines": (
                "- Turn off main electrical power if safe to do so.\n"
                "- Keep drinking water and essential medications in a waterproof bag."
            ),
            "emergency_contacts": "Local Emergency Number: 112 (verify for your region)",
            "source_reference": "Sample Demo Guidance — verify with regional authority",
        },
        {
            "disaster_type": "FIRE",
            "title": "Fire Evacuation & Smoke Safety (Sample Guidance)",
            "evacuation_instructions": (
                "1. Leave the building immediately using the nearest safe exit.\n"
                "2. Stay low to avoid smoke inhalation.\n"
                "3. Do not use elevators."
            ),
            "safety_guidelines": (
                "- Close doors behind you if safe to slow fire spread.\n"
                "- Call local emergency services once at a safe distance."
            ),
            "emergency_contacts": "Local Emergency Number: 112 (verify for your region)",
            "source_reference": "Sample Demo Guidance — verify with regional authority",
        },
    ]

    demo_contacts = [
        {
            "label": "Emergency Services (Configurable Default)",
            "phone": "112",
            "category": "EMERGENCY",
            "region": "General (Verify locally)",
        },
        {
            "label": "Sample Disaster Helpline (Demo)",
            "phone": "000-0199",
            "category": "HELPLINE",
            "region": "Demo Region",
        },
    ]

    async with _session_factory() as session:
        for item in demo_resources:
            existing = await session.execute(
                select(Resource).where(Resource.name == item["name"])
            )
            if existing.scalar_one_or_none() is None:
                session.add(
                    Resource(
                        id=str(uuid.uuid4()),
                        name=item["name"],
                        resource_type=item["resource_type"],
                        availability_status=ResourceAvailability.AVAILABLE.value,
                        location_text=item["location_text"],
                        crew_size=item["crew_size"],
                        is_demo=True,
                    )
                )

        for s in demo_shelters:
            existing_s = await session.execute(
                select(Shelter).where(Shelter.name == s["name"])
            )
            if existing_s.scalar_one_or_none() is None:
                session.add(
                    Shelter(
                        id=str(uuid.uuid4()),
                        name=s["name"],
                        address=s["address"],
                        capacity=s["capacity"],
                        facilities=s["facilities"],
                        facility_tags=s["facility_tags"],
                        contact_name=s["contact_name"],
                        contact_phone=s["contact_phone"],
                        latitude=s["latitude"],
                        longitude=s["longitude"],
                        accessibility_notes=s["accessibility_notes"],
                        opening_hours_text=s["opening_hours_text"],
                        is_active=True,
                        is_demo=True,
                    )
                )

        for g in demo_guidance:
            existing_g = await session.execute(
                select(SafetyGuidance).where(SafetyGuidance.title == g["title"])
            )
            if existing_g.scalar_one_or_none() is None:
                session.add(
                    SafetyGuidance(
                        id=str(uuid.uuid4()),
                        disaster_type=g["disaster_type"],
                        title=g["title"],
                        evacuation_instructions=g["evacuation_instructions"],
                        safety_guidelines=g["safety_guidelines"],
                        emergency_contacts=g["emergency_contacts"],
                        source_reference=g["source_reference"],
                        is_demo=True,
                    )
                )

        for c in demo_contacts:
            existing_c = await session.execute(
                select(EmergencyContact).where(EmergencyContact.label == c["label"])
            )
            if existing_c.scalar_one_or_none() is None:
                session.add(
                    EmergencyContact(
                        id=str(uuid.uuid4()),
                        label=c["label"],
                        phone=c["phone"],
                        category=c["category"],
                        region=c["region"],
                        is_demo=True,
                    )
                )

        await session.commit()
    print("Demo resources, shelters, guidance, and contacts seeded.")


if __name__ == "__main__":
    asyncio.run(seed_demo_data())
