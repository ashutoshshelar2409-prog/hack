"""Seed clearly labelled Pune sample data for demonstrations and testing."""

import asyncio
import uuid

from sqlalchemy import select

from app.core.database import get_engine
from app.models.enums import (
    AssignmentStatus,
    IncidentPriority,
    IncidentStatus,
    IncidentType,
    LocationSource,
    ResourceAvailability,
    ResourceType,
)
from app.models.incident import Incident, IncidentEvent
from app.models.resource import Resource, ResourceAssignment
from app.models.safety import EmergencyContact, SafetyGuidance, Shelter
from app.services.ai_advisory import run_incident_ai_advisory

asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


async def seed_demo_data() -> None:
    """Insert Pune sample resources, shelters, guidance, contacts, and clustered incidents."""
    engine = get_engine()
    if engine is None:
        print("DATABASE_URL is not configured. Skipping seed.")
        return

    from app.core.database import _session_factory

    if _session_factory is None:
        return

    demo_resources = [
        {
            "name": "Sample Ambulance A-01 (Demo)",
            "resource_type": ResourceType.AMBULANCE.value,
            "availability_status": ResourceAvailability.ASSIGNED.value,
            "location_text": "Shivajinagar Station, Pune (Demo)",
            "crew_size": 3,
        },
        {
            "name": "Sample Ambulance A-02 (Demo)",
            "resource_type": ResourceType.AMBULANCE.value,
            "availability_status": ResourceAvailability.AVAILABLE.value,
            "location_text": "Kothrud Base, Pune (Demo)",
            "crew_size": 3,
        },
        {
            "name": "Sample Ambulance A-03 (Demo)",
            "resource_type": ResourceType.AMBULANCE.value,
            "availability_status": ResourceAvailability.MAINTENANCE.value,
            "location_text": "Hinjewadi Hub, Pune (Demo)",
            "crew_size": 3,
        },
        {
            "name": "Sample Fire Truck F-01 (Demo)",
            "resource_type": ResourceType.FIRE_TRUCK.value,
            "availability_status": ResourceAvailability.ASSIGNED.value,
            "location_text": "Kasba Peth Fire Station, Pune (Demo)",
            "crew_size": 5,
        },
        {
            "name": "Sample Fire Truck F-02 (Demo)",
            "resource_type": ResourceType.FIRE_TRUCK.value,
            "availability_status": ResourceAvailability.AVAILABLE.value,
            "location_text": "Hadapsar Depot, Pune (Demo)",
            "crew_size": 5,
        },
        {
            "name": "Sample Rescue Team R-01 (Demo)",
            "resource_type": ResourceType.RESCUE_TEAM.value,
            "availability_status": ResourceAvailability.AVAILABLE.value,
            "location_text": "Swargate Civil Hub, Pune (Demo)",
            "crew_size": 6,
        },
        {
            "name": "Sample Rescue Team R-02 (Demo)",
            "resource_type": ResourceType.RESCUE_TEAM.value,
            "availability_status": ResourceAvailability.AVAILABLE.value,
            "location_text": "Deccan Gymkhana Unit, Pune (Demo)",
            "crew_size": 6,
        },
    ]

    demo_shelters = [
        {
            "name": "Sample Shivajinagar Civic Shelter (Demo)",
            "address": "JM Road, Shivajinagar, Pune (Demo Address)",
            "capacity": 200,
            "facilities": "Drinking water, basic medical room, backup power, wheelchair ramp",
            "facility_tags": "water,medical,power,wheelchair",
            "contact_name": "Demo Coordinator (Shivajinagar)",
            "contact_phone": "020-0000-0101 (Sample)",
            "latitude": 18.5308,
            "longitude": 73.8475,
            "accessibility_notes": "Step-free ground floor entrance.",
            "opening_hours_text": "24/7 during active alerts (Sample)",
        },
        {
            "name": "Sample Kothrud Community Hall (Demo)",
            "address": "Karve Road, Kothrud, Pune (Demo Address)",
            "capacity": 250,
            "facilities": "Drinking water, food distribution, toilets, wheelchair access",
            "facility_tags": "water,food,toilets,wheelchair",
            "contact_name": "Demo Facility Desk (Kothrud)",
            "contact_phone": "020-0000-0102 (Sample)",
            "latitude": 18.5074,
            "longitude": 73.8077,
            "accessibility_notes": "Accessible restrooms available.",
            "opening_hours_text": "Open during emergency activation (Sample)",
        },
        {
            "name": "Sample Swargate Relief Center (Demo)",
            "address": "Swargate Chowk, Pune (Demo Address)",
            "capacity": 180,
            "facilities": "Water, food, first aid, backup generator",
            "facility_tags": "water,food,medical,power",
            "contact_name": "Demo Relief Desk (Swargate)",
            "contact_phone": "020-0000-0103 (Sample)",
            "latitude": 18.5018,
            "longitude": 73.8636,
            "accessibility_notes": "Ground floor hall.",
            "opening_hours_text": "24/7 during active alerts (Sample)",
        },
        {
            "name": "Sample Hadapsar School Shelter (Demo)",
            "address": "Solapur Road, Hadapsar, Pune (Demo Address)",
            "capacity": 300,
            "facilities": "Drinking water, food, toilets",
            "facility_tags": "water,food,toilets",
            "contact_name": "Demo School Admin (Hadapsar)",
            "contact_phone": "020-0000-0104 (Sample)",
            "latitude": 18.5089,
            "longitude": 73.9259,
            "accessibility_notes": "Ramp at east gate.",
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
        {
            "disaster_type": "ACCIDENT",
            "title": "Road Accident Scene Safety (Sample Guidance)",
            "evacuation_instructions": (
                "1. Move to a safe roadside area away from traffic if uninjured.\n"
                "2. Turn on hazard lights and place warning triangles if safe."
            ),
            "safety_guidelines": (
                "- Do not move severely injured persons unless there is immediate fire/danger.\n"
                "- Call 112 and share exact landmark."
            ),
            "emergency_contacts": "Local Emergency Number: 112 (verify for your region)",
            "source_reference": "Sample Demo Guidance — verify with regional authority",
        },
    ]

    demo_contacts = [
        {
            "label": "Emergency Services (India Default)",
            "phone": "112",
            "category": "EMERGENCY",
            "region": "India (Verify locally)",
        },
        {
            "label": "Sample Pune Disaster Control (Demo)",
            "phone": "020-0000-0100",
            "category": "HELPLINE",
            "region": "Pune (Sample Data)",
        },
    ]

    demo_incidents = [
        {
            "reference": "INC-DEMO01",
            "incident_type": IncidentType.FLOOD.value,
            "description": "Heavy waterlogging near Mutha riverbank; 4 people stranded on ground floor (Sample Demo).",
            "location_text": "Swargate Riverbank Road, Pune (Demo)",
            "latitude": 18.5021,
            "longitude": 73.8632,
            "priority": IncidentPriority.CRITICAL.value,
            "status": IncidentStatus.IN_PROGRESS.value,
        },
        {
            "reference": "INC-DEMO02",
            "incident_type": IncidentType.FIRE.value,
            "description": "Electrical transformer smoke and fire near commercial complex (Sample Demo).",
            "location_text": "FC Road, Shivajinagar, Pune (Demo)",
            "latitude": 18.5284,
            "longitude": 73.8441,
            "priority": IncidentPriority.HIGH.value,
            "status": IncidentStatus.IN_PROGRESS.value,
        },
        {
            "reference": "INC-DEMO03",
            "incident_type": IncidentType.FLOOD.value,
            "description": "Rising storm water blocking underpass near Swargate bus depot (Sample Demo).",
            "location_text": "Swargate Underpass, Pune (Demo)",
            "latitude": 18.5018,
            "longitude": 73.8635,
            "priority": IncidentPriority.HIGH.value,
            "status": IncidentStatus.ACKNOWLEDGED.value,
        },
        {
            "reference": "INC-DEMO04",
            "incident_type": IncidentType.FLOOD.value,
            "description": "Water entering residential lane near Swargate Chowk (Sample Demo).",
            "location_text": "Swargate Chowk East, Pune (Demo)",
            "latitude": 18.5025,
            "longitude": 73.8629,
            "priority": IncidentPriority.MEDIUM.value,
            "status": IncidentStatus.SUBMITTED.value,
        },
        {
            "reference": "INC-DEMO05",
            "incident_type": IncidentType.FLOOD.value,
            "description": "Drain overflow near Swargate market area (Sample Demo).",
            "location_text": "Swargate Market Lane, Pune (Demo)",
            "latitude": 18.5015,
            "longitude": 73.8640,
            "priority": IncidentPriority.HIGH.value,
            "status": IncidentStatus.UNDER_REVIEW.value,
        },
        {
            "reference": "INC-DEMO06",
            "incident_type": IncidentType.ACCIDENT.value,
            "description": "Multi-vehicle collision near Shivajinagar junction; 2 injured, one person trapped (Sample Demo).",
            "location_text": "Shivajinagar Junction, Pune (Demo)",
            "latitude": 18.5280,
            "longitude": 73.8445,
            "priority": IncidentPriority.CRITICAL.value,
            "status": IncidentStatus.SUBMITTED.value,
        },
        {
            "reference": "INC-DEMO07",
            "incident_type": IncidentType.MEDICAL.value,
            "description": "Elderly commuter collapsed near Deccan bus stop (Sample Demo).",
            "location_text": "Deccan Gymkhana, Pune (Demo)",
            "latitude": 18.5287,
            "longitude": 73.8438,
            "priority": IncidentPriority.MEDIUM.value,
            "status": IncidentStatus.ACKNOWLEDGED.value,
        },
        {
            "reference": "INC-DEMO08",
            "incident_type": IncidentType.ACCIDENT.value,
            "description": "Two-wheeler skid on Karve Road near Kothrud stand (Sample Demo).",
            "location_text": "Karve Road, Kothrud, Pune (Demo)",
            "latitude": 18.5074,
            "longitude": 73.8077,
            "priority": IncidentPriority.MEDIUM.value,
            "status": IncidentStatus.SUBMITTED.value,
        },
        {
            "reference": "INC-DEMO09",
            "incident_type": IncidentType.FLOOD.value,
            "description": "Fallen branch and water puddle cleared near Kothrud depot (Sample Demo).",
            "location_text": "Kothrud Depot Road, Pune (Demo)",
            "latitude": 18.5078,
            "longitude": 73.8082,
            "priority": IncidentPriority.LOW.value,
            "status": IncidentStatus.RESOLVED.value,
        },
    ]

    async with _session_factory() as session:
        resource_map: dict[str, Resource] = {}
        for item in demo_resources:
            existing = (
                await session.execute(select(Resource).where(Resource.name == item["name"]))
            ).scalar_one_or_none()
            if existing is None:
                res_obj = Resource(
                    id=str(uuid.uuid4()),
                    name=item["name"],
                    resource_type=item["resource_type"],
                    availability_status=item["availability_status"],
                    location_text=item["location_text"],
                    crew_size=item["crew_size"],
                    is_demo=True,
                )
                session.add(res_obj)
                resource_map[item["name"]] = res_obj
            else:
                resource_map[item["name"]] = existing

        for s in demo_shelters:
            existing_s = (
                await session.execute(select(Shelter).where(Shelter.name == s["name"]))
            ).scalar_one_or_none()
            if existing_s is None:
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
            existing_g = (
                await session.execute(
                    select(SafetyGuidance).where(SafetyGuidance.title == g["title"])
                )
            ).scalar_one_or_none()
            if existing_g is None:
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
            existing_c = (
                await session.execute(
                    select(EmergencyContact).where(EmergencyContact.label == c["label"])
                )
            ).scalar_one_or_none()
            if existing_c is None:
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

        incident_map: dict[str, Incident] = {}
        newly_created_incidents: list[Incident] = []
        for inc_data in demo_incidents:
            existing_i = (
                await session.execute(
                    select(Incident).where(Incident.reference == inc_data["reference"])
                )
            ).scalar_one_or_none()
            if existing_i is None:
                inc_obj = Incident(
                    id=str(uuid.uuid4()),
                    reference=inc_data["reference"],
                    incident_type=inc_data["incident_type"],
                    description=inc_data["description"],
                    location_text=inc_data["location_text"],
                    latitude=inc_data["latitude"],
                    longitude=inc_data["longitude"],
                    location_source=LocationSource.MAP_PIN.value,
                    priority=inc_data["priority"],
                    status=inc_data["status"],
                    is_demo=True,
                )
                session.add(inc_obj)
                session.add(
                    IncidentEvent(
                        incident_id=inc_obj.id,
                        event_type="SUBMITTED",
                        from_value=None,
                        to_value=IncidentStatus.SUBMITTED.value,
                        public_visible=True,
                    )
                )
                incident_map[inc_data["reference"]] = inc_obj
                newly_created_incidents.append(inc_obj)
            else:
                incident_map[inc_data["reference"]] = existing_i

        await session.commit()

        # Link demo active assignments for A-01 -> INC-DEMO01 and F-01 -> INC-DEMO02
        demo_links = [
            (
                "INC-DEMO01",
                "Sample Ambulance A-01 (Demo)",
                AssignmentStatus.EN_ROUTE.value,
                "En route to Swargate riverbank (Sample)",
            ),
            (
                "INC-DEMO02",
                "Sample Fire Truck F-01 (Demo)",
                AssignmentStatus.ON_SCENE.value,
                "On scene at FC Road (Sample)",
            ),
        ]
        for ref, res_name, assign_status, notes in demo_links:
            inc = incident_map.get(ref)
            res = resource_map.get(res_name)
            if inc and res:
                existing_assign = (
                    await session.execute(
                        select(ResourceAssignment).where(
                            ResourceAssignment.resource_id == res.id,
                            ResourceAssignment.assignment_status.in_(
                                ["ASSIGNED", "EN_ROUTE", "ON_SCENE"]
                            ),
                        )
                    )
                ).scalar_one_or_none()
                if existing_assign is None:
                    session.add(
                        ResourceAssignment(
                            id=str(uuid.uuid4()),
                            incident_id=inc.id,
                            resource_id=res.id,
                            assignment_status=assign_status,
                            notes=notes,
                        )
                    )
        await session.commit()

        # Generate AI advisory suggestions for newly seeded demo incidents
        for inc_obj in newly_created_incidents:
            await run_incident_ai_advisory(session, inc_obj)

    await engine.dispose()
    print("Pune demo resources, shelters, guidance, contacts, and clustered incidents seeded.")


if __name__ == "__main__":
    asyncio.run(seed_demo_data())
