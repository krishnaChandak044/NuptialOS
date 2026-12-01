import crypto from "node:crypto";
import { db } from "./index";
import {
  accommodationRequests,
  auditEvents,
  communicationActivities,
  events,
  guestGroups,
  guests,
  incidents,
  memberships,
  properties,
  roomAllocations,
  roomAssignmentGuests,
  roomAssignments,
  roomTypes,
  rsvps,
  scheduleItems,
  tasks,
  users,
  vendors,
  workspaces,
} from "./schema";
import { hashPassword } from "@/lib/auth";
import { ROLE_DEFAULTS } from "@/lib/permissions";

export async function seedExtraOperationalData(wsId = "ws-meera-rohan-2026") {
  const existingComms = await db
    .select({ id: communicationActivities.id })
    .from(communicationActivities)
    .limit(1);

  if (existingComms.length === 0) {
    await db.insert(communicationActivities).values([
      {
        id: "comm-1",
        workspaceId: wsId,
        guestId: "gst-siddharth",
        eventId: "evt-ceremony",
        channel: "phone",
        purpose: "Confirm ceremony attendance & room sharing preference",
        status: "follow_up_due",
        outcome: "voicemail",
        ownerUserId: "usr-priya",
        dueDate: "2026-12-01",
        nextAction: "Call again after 6 PM IST",
      },
      {
        id: "comm-2",
        workspaceId: wsId,
        guestId: "gst-sunita",
        eventId: "evt-welcome",
        channel: "whatsapp",
        purpose: "Share Taj Lakeview room confirmation & airport pickup",
        templateName: "Hotel Confirmation & Pickup",
        messageDraft:
          "Namaste Sunita Aunty, your accessible room at Taj Lakeview Udaipur (Ref: TAJ-CNF-99412) is confirmed for Dec 10-13. Our team will meet AI-471 at the airport.",
        status: "ready",
        outcome: "pending",
        ownerUserId: "usr-vikram",
        dueDate: "2026-12-02",
        nextAction: "Review & send via WhatsApp",
      },
      {
        id: "comm-3",
        workspaceId: wsId,
        guestId: "gst-maya",
        eventId: "evt-reception",
        channel: "whatsapp",
        purpose: "Confirm baby cot & Reception attendance",
        status: "sent_or_called",
        outcome: "sent",
        ownerUserId: "usr-priya",
        dueDate: "2026-11-30",
        nextAction: "Awaiting reply on Reception",
      },
    ]);
  }

  const existingSchedule = await db
    .select({ id: scheduleItems.id })
    .from(scheduleItems)
    .limit(1);

  if (existingSchedule.length === 0) {
    await db.insert(scheduleItems).values([
      {
        id: "sch-1",
        workspaceId: wsId,
        eventId: "evt-welcome",
        title: "Airport shuttle Batch 1 arrives at Taj",
        startAt: new Date("2026-12-10T10:30:00+05:30").toISOString(),
        endAt: new Date("2026-12-10T11:30:00+05:30").toISOString(),
        location: "Taj Main Porch",
        ownerUserId: "usr-kabir",
        setupRequirements: "Welcome garlands + cold towels + baggage tags",
        contingencyNotes: "Backup Innova parked at gate 2",
        status: "ready",
      },
      {
        id: "sch-2",
        workspaceId: wsId,
        eventId: "evt-welcome",
        title: "Mehendi artists setup & seating check",
        startAt: new Date("2026-12-10T11:30:00+05:30").toISOString(),
        endAt: new Date("2026-12-10T12:30:00+05:30").toISOString(),
        location: "Courtyard Lawn",
        ownerUserId: "usr-ananya",
        setupRequirements: "6 shaded bolsters, acoustic speaker check",
        contingencyNotes: "Move to Crystal Foyer if wind picks up",
        status: "pending",
      },
      {
        id: "sch-3",
        workspaceId: wsId,
        eventId: "evt-sangeet",
        title: "Sangeet soundcheck & stage lighting cue",
        startAt: new Date("2026-12-11T17:00:00+05:30").toISOString(),
        endAt: new Date("2026-12-11T18:30:00+05:30").toISOString(),
        location: "Crystal Ballroom",
        ownerUserId: "usr-kabir",
        setupRequirements: "DJ console + wireless mics x4 + backup tracks USB",
        status: "pending",
      },
      {
        id: "sch-4",
        workspaceId: wsId,
        eventId: "evt-ceremony",
        title: "Baraat assembly & safas distribution",
        startAt: new Date("2026-12-12T08:45:00+05:30").toISOString(),
        endAt: new Date("2026-12-12T09:15:00+05:30").toISOString(),
        location: "Lakefront Gate",
        ownerUserId: "usr-kabir",
        setupRequirements: "45 safas, dhol players, water bottles",
        status: "pending",
      },
    ]);
  }

  const existingIncidents = await db
    .select({ id: incidents.id })
    .from(incidents)
    .limit(1);

  if (existingIncidents.length === 0) {
    await db.insert(incidents).values([
      {
        id: "inc-1",
        workspaceId: wsId,
        eventId: "evt-welcome",
        guestId: "gst-maya",
        title: "Confirm tree-nut free kids meal options with Taj chef",
        severity: "high",
        status: "open",
        ownerUserId: "usr-ananya",
        description:
          "Ensure separate allergen-safe prep station is signed off before Dec 10 lunch.",
        nextUpdateAt: "2026-12-03",
      },
    ]);
  }

  const existingVendors = await db
    .select({ id: vendors.id })
    .from(vendors)
    .limit(1);

  if (existingVendors.length === 0) {
    await db.insert(vendors).values([
      {
        id: "vnd-1",
        workspaceId: wsId,
        name: "Taj Lakeview Hospitality & Banquets",
        category: "venue",
        contactName: "Neha Rathore",
        contactPhone: "+91 294 242 9000",
        contactEmail: "events.udaipur@taj.example.com",
        agreementStatus: "deposit_paid",
        plannedAmountCents: 185000000,
        dueAmountCents: 65000000,
        paidAmountCents: 120000000,
        currency: "INR",
        dueDate: "2026-12-05",
        notes: "Includes 4 event lawns + banquet menus.",
      },
      {
        id: "vnd-2",
        workspaceId: wsId,
        name: "Udaipur Floral & Mandap Studio",
        category: "decor",
        contactName: "Aarav Singhania",
        contactPhone: "+91 98290 55112",
        contactEmail: "studio@udaipurfloral.example.com",
        agreementStatus: "contracted",
        plannedAmountCents: 42000000,
        dueAmountCents: 21000000,
        paidAmountCents: 21000000,
        currency: "INR",
        dueDate: "2026-12-08",
        notes: "Marigold + mogra floral mandap; load-in Dec 11 night.",
      },
      {
        id: "vnd-3",
        workspaceId: wsId,
        name: "Katha Visuals Photography",
        category: "photography",
        contactName: "Rhea Menon",
        contactPhone: "+91 98192 33004",
        contactEmail: "hello@kathavisuals.example.com",
        agreementStatus: "settled",
        plannedAmountCents: 28000000,
        dueAmountCents: 0,
        paidAmountCents: 28000000,
        currency: "INR",
        dueDate: "2026-11-25",
        notes: "4-person crew covered; hotel rooms at Aravalli.",
      },
      {
        id: "vnd-4",
        workspaceId: wsId,
        name: "Mewar Fleet & Airport Shuttles",
        category: "transport",
        contactName: "Harish Rathore",
        contactPhone: "+91 94141 88220",
        agreementStatus: "quoted",
        plannedAmountCents: 9500000,
        dueAmountCents: 9500000,
        paidAmountCents: 0,
        currency: "INR",
        dueDate: "2026-12-04",
        notes: "4 Innovas + 2 Tempo Travellers for Dec 9-13.",
      },
    ]);
  }
}

export async function seedDatabase() {
  const existing = await db.select().from(workspaces).limit(1);
  if (existing.length > 0) {
    await seedExtraOperationalData(existing[0].id);
    return { seeded: false, message: "Database already contains a workspace." };
  }

  const wsId = "ws-meera-rohan-2026";
  const passwordHash = hashPassword("nuptialos-demo");

  const userIds = {
    lead: "usr-ananya",
    rooms: "usr-vikram",
    family: "usr-priya",
    dayof: "usr-kabir",
    viewer: "usr-raj",
  };

  await db.insert(users).values([
    {
      id: userIds.lead,
      email: "lead@nuptialos.app",
      name: "Ananya Sharma",
      passwordHash,
    },
    {
      id: userIds.rooms,
      email: "rooms@nuptialos.app",
      name: "Vikram Patel",
      passwordHash,
    },
    {
      id: userIds.family,
      email: "family@nuptialos.app",
      name: "Priya Kapoor",
      passwordHash,
    },
    {
      id: userIds.dayof,
      email: "dayof@nuptialos.app",
      name: "Kabir Mehta",
      passwordHash,
    },
    {
      id: userIds.viewer,
      email: "viewer@nuptialos.app",
      name: "Raj Malhotra",
      passwordHash,
    },
  ]);

  await db.insert(workspaces).values({
    id: wsId,
    name: "Meera & Rohan Wedding",
    slug: "meera-rohan-2026",
    timezone: "Asia/Kolkata",
    weddingDate: "2026-12-12",
  });

  await db.insert(memberships).values([
    {
      id: "mem-lead",
      workspaceId: wsId,
      userId: userIds.lead,
      role: "planning_lead",
      status: "active",
      ...ROLE_DEFAULTS.planning_lead,
    },
    {
      id: "mem-rooms",
      workspaceId: wsId,
      userId: userIds.rooms,
      role: "accommodation_coordinator",
      status: "active",
      ...ROLE_DEFAULTS.accommodation_coordinator,
    },
    {
      id: "mem-family",
      workspaceId: wsId,
      userId: userIds.family,
      role: "family_coordinator",
      status: "active",
      ...ROLE_DEFAULTS.family_coordinator,
    },
    {
      id: "mem-dayof",
      workspaceId: wsId,
      userId: userIds.dayof,
      role: "day_of_coordinator",
      status: "active",
      ...ROLE_DEFAULTS.day_of_coordinator,
    },
    {
      id: "mem-viewer",
      workspaceId: wsId,
      userId: userIds.viewer,
      role: "viewer",
      status: "active",
      ...ROLE_DEFAULTS.viewer,
    },
  ]);

  const evtIds = {
    welcome: "evt-welcome",
    sangeet: "evt-sangeet",
    ceremony: "evt-ceremony",
    reception: "evt-reception",
  };

  await db.insert(events).values([
    {
      id: evtIds.welcome,
      workspaceId: wsId,
      name: "Welcome Lunch & Mehendi",
      startAt: new Date("2026-12-10T12:30:00+05:30").toISOString(),
      endAt: new Date("2026-12-10T17:30:00+05:30").toISOString(),
      timezone: "Asia/Kolkata",
      venueName: "Courtyard Lawn, Taj Lakeview",
      address: "Fateh Sagar Road, Udaipur",
      status: "confirmed",
      audienceNotes: "Out-of-town guests & close family",
      updatedByUserId: userIds.lead,
    },
    {
      id: evtIds.sangeet,
      workspaceId: wsId,
      name: "Sangeet Night",
      startAt: new Date("2026-12-11T19:00:00+05:30").toISOString(),
      endAt: new Date("2026-12-11T23:30:00+05:30").toISOString(),
      timezone: "Asia/Kolkata",
      venueName: "Crystal Ballroom, Taj Lakeview",
      address: "Fateh Sagar Road, Udaipur",
      status: "confirmed",
      audienceNotes: "All guests",
      updatedByUserId: userIds.lead,
    },
    {
      id: evtIds.ceremony,
      workspaceId: wsId,
      name: "Wedding Ceremony",
      startAt: new Date("2026-12-12T10:00:00+05:30").toISOString(),
      endAt: new Date("2026-12-12T14:00:00+05:30").toISOString(),
      timezone: "Asia/Kolkata",
      venueName: "Mandap Terrace, Taj Lakeview",
      address: "Fateh Sagar Road, Udaipur",
      status: "confirmed",
      audienceNotes: "All guests · Baraat departs 09:15 IST",
      updatedByUserId: userIds.lead,
    },
    {
      id: evtIds.reception,
      workspaceId: wsId,
      name: "Reception Dinner",
      startAt: new Date("2026-12-12T20:00:00+05:30").toISOString(),
      endAt: new Date("2026-12-13T00:00:00+05:30").toISOString(),
      timezone: "Asia/Kolkata",
      venueName: "Grand Pavilion, Taj Lakeview",
      address: "Fateh Sagar Road, Udaipur",
      status: "confirmed",
      audienceNotes: "All guests + local invitees",
      updatedByUserId: userIds.lead,
    },
  ]);

  const grpIds = {
    bhatia: "grp-bhatia",
    desai: "grp-desai",
    nair: "grp-nair",
    singh: "grp-singh",
  };

  await db.insert(guestGroups).values([
    {
      id: grpIds.bhatia,
      workspaceId: wsId,
      name: "Bhatia Household (Delhi)",
      notes: "Arriving on morning flight AI-471",
      updatedByUserId: userIds.family,
    },
    {
      id: grpIds.desai,
      workspaceId: wsId,
      name: "Desai Family (London)",
      notes: "Travelling with infant; requires ground-floor or lift access",
      updatedByUserId: userIds.family,
    },
    {
      id: grpIds.nair,
      workspaceId: wsId,
      name: "Nair Household (Mumbai)",
      updatedByUserId: userIds.family,
    },
    {
      id: grpIds.singh,
      workspaceId: wsId,
      name: "College Friends Group",
      updatedByUserId: userIds.family,
    },
  ]);

  const gIds = {
    sunita: "gst-sunita",
    arvind: "gst-arvind",
    maya: "gst-maya",
    dev: "gst-dev",
    kavita: "gst-kavita",
    siddharth: "gst-siddharth",
    tara: "gst-tara",
    taraDup: "gst-tara-dup",
  };

  await db.insert(guests).values([
    {
      id: gIds.sunita,
      workspaceId: wsId,
      groupId: grpIds.bhatia,
      displayName: "Sunita Bhatia",
      preferredName: "Sunita Aunty",
      phone: "+91 98110 22341",
      email: "sunita.bhatia@example.com",
      preferredChannel: "whatsapp",
      side: "bride",
      arrivalDate: "2026-12-10",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: true,
      dietaryNeedFlag: false,
      restrictedNotes: "Knee mobility support; prefers room close to elevator.",
      publicNotes: "Bride's maternal aunt",
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.arvind,
      workspaceId: wsId,
      groupId: grpIds.bhatia,
      displayName: "Arvind Bhatia",
      phone: "+91 98110 22342",
      email: "arvind.bhatia@example.com",
      preferredChannel: "phone",
      side: "bride",
      arrivalDate: "2026-12-10",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: true,
      restrictedNotes: "Low-sodium vegetarian meal requested.",
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.maya,
      workspaceId: wsId,
      groupId: grpIds.desai,
      displayName: "Maya Desai",
      phone: "+44 7700 900123",
      email: "maya.desai@example.co.uk",
      preferredChannel: "whatsapp",
      side: "groom",
      arrivalDate: "2026-12-09",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: true,
      restrictedNotes: "Severe tree-nut allergy; traveling with 1-year-old.",
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.dev,
      workspaceId: wsId,
      groupId: grpIds.desai,
      displayName: "Dev Desai",
      phone: "+44 7700 900124",
      email: "dev.desai@example.co.uk",
      preferredChannel: "email",
      side: "groom",
      arrivalDate: "2026-12-09",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: false,
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.kavita,
      workspaceId: wsId,
      groupId: grpIds.nair,
      displayName: "Kavita Nair",
      phone: "+91 98201 44510",
      email: "kavita.nair@example.com",
      preferredChannel: "whatsapp",
      side: "bride",
      arrivalDate: "2026-12-11",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: false,
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.siddharth,
      workspaceId: wsId,
      groupId: grpIds.singh,
      displayName: "Siddharth Rao",
      phone: "+91 99001 77820",
      email: "sid.rao@example.com",
      preferredChannel: "whatsapp",
      side: "groom",
      arrivalDate: "2026-12-10",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: false,
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.tara,
      workspaceId: wsId,
      groupId: grpIds.singh,
      displayName: "Tara Sen",
      phone: "+91 98300 61234",
      email: "tara.sen@example.com",
      preferredChannel: "whatsapp",
      side: "shared",
      arrivalDate: "2026-12-10",
      departureDate: "2026-12-13",
      accommodationNeeded: true,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: false,
      updatedByUserId: userIds.family,
    },
    {
      id: gIds.taraDup,
      workspaceId: wsId,
      groupId: null,
      displayName: "Tara Sen",
      phone: "9830061234",
      email: null,
      preferredChannel: "phone",
      side: "groom",
      arrivalDate: "2026-12-11",
      departureDate: "2026-12-13",
      accommodationNeeded: false,
      accessibilityNeedFlag: false,
      dietaryNeedFlag: false,
      publicNotes: "Entered from groom friends spreadsheet — review for merge",
      updatedByUserId: userIds.family,
    },
  ]);

  const rsvpRows = [
    { guestId: gIds.sunita, eventId: evtIds.welcome, responseState: "attending" as const },
    { guestId: gIds.sunita, eventId: evtIds.sangeet, responseState: "attending" as const },
    { guestId: gIds.sunita, eventId: evtIds.ceremony, responseState: "attending" as const },
    { guestId: gIds.sunita, eventId: evtIds.reception, responseState: "attending" as const },
    { guestId: gIds.arvind, eventId: evtIds.welcome, responseState: "attending" as const },
    { guestId: gIds.arvind, eventId: evtIds.ceremony, responseState: "attending" as const },
    { guestId: gIds.maya, eventId: evtIds.welcome, responseState: "attending" as const },
    { guestId: gIds.maya, eventId: evtIds.sangeet, responseState: "attending" as const },
    { guestId: gIds.maya, eventId: evtIds.ceremony, responseState: "attending" as const },
    { guestId: gIds.maya, eventId: evtIds.reception, responseState: "tentative" as const },
    { guestId: gIds.dev, eventId: evtIds.ceremony, responseState: "attending" as const },
    { guestId: gIds.kavita, eventId: evtIds.sangeet, responseState: "attending" as const },
    { guestId: gIds.kavita, eventId: evtIds.ceremony, responseState: "attending" as const },
    { guestId: gIds.siddharth, eventId: evtIds.ceremony, responseState: "pending" as const },
    { guestId: gIds.tara, eventId: evtIds.ceremony, responseState: "attending" as const },
  ];

  await db.insert(rsvps).values(
    rsvpRows.map((r, idx) => ({
      id: `rsvp-${idx + 1}`,
      workspaceId: wsId,
      guestId: r.guestId,
      eventId: r.eventId,
      responseState: r.responseState,
      partyCount: 1,
      responseSource: "coordinator",
      updatedByUserId: userIds.family,
    }))
  );

  // Properties & Room Blocks
  const propIds = {
    taj: "prop-taj",
    aravalli: "prop-aravalli",
  };

  await db.insert(properties).values([
    {
      id: propIds.taj,
      workspaceId: wsId,
      name: "Taj Lakeview Udaipur",
      address: "Fateh Sagar Road, Udaipur 313001",
      contactName: "Neha Rathore (Reservations Desk)",
      contactPhone: "+91 294 242 9000",
      contactEmail: "groups.udaipur@taj.example.com",
      checkInTime: "14:00",
      checkOutTime: "11:00",
      bookingDeadline: "2026-12-03",
      cancellationTerms: "Free modifications until 72h prior to check-in.",
      notes: "Primary wedding venue property.",
      updatedByUserId: userIds.rooms,
    },
    {
      id: propIds.aravalli,
      workspaceId: wsId,
      name: "Aravalli Boutique Suites",
      address: "Ambamata Scheme, Udaipur 313001",
      contactName: "Ramesh Joshi",
      contactPhone: "+91 294 243 1188",
      contactEmail: "desk@aravallisuites.example.com",
      checkInTime: "13:00",
      checkOutTime: "11:00",
      bookingDeadline: "2026-12-05",
      cancellationTerms: "50% retention inside 5 days.",
      notes: "8 min shuttle from Taj Lakeview.",
      updatedByUserId: userIds.rooms,
    },
  ]);

  const rtIds = {
    tajAccessible: "rt-taj-acc",
    tajDeluxe: "rt-taj-dlx",
    aravalliSuite: "rt-ara-suite",
  };

  await db.insert(roomTypes).values([
    {
      id: rtIds.tajAccessible,
      workspaceId: wsId,
      propertyId: propIds.taj,
      name: "Lakeview King (Accessible)",
      maxOccupancy: 2,
      accessible: true,
      cotAvailable: true,
      amenities: "Elevator access, roll-in shower, king bed",
      ratePerNightCents: 1850000,
      currency: "INR",
    },
    {
      id: rtIds.tajDeluxe,
      workspaceId: wsId,
      propertyId: propIds.taj,
      name: "Deluxe Twin / King",
      maxOccupancy: 3,
      accessible: false,
      cotAvailable: true,
      amenities: "Balcony, breakfast included",
      ratePerNightCents: 1550000,
      currency: "INR",
    },
    {
      id: rtIds.aravalliSuite,
      workspaceId: wsId,
      propertyId: propIds.aravalli,
      name: "Garden Family Suite",
      maxOccupancy: 4,
      accessible: false,
      cotAvailable: true,
      amenities: "Living area, baby cot on request",
      ratePerNightCents: 1100000,
      currency: "INR",
    },
  ]);

  const allocIds = {
    tajAccBlock: "alloc-taj-acc",
    tajDlxBlock: "alloc-taj-dlx",
    araBlock: "alloc-ara-suite",
  };

  await db.insert(roomAllocations).values([
    {
      id: allocIds.tajAccBlock,
      workspaceId: wsId,
      propertyId: propIds.taj,
      roomTypeId: rtIds.tajAccessible,
      label: "Taj Accessible Wing Block",
      quantityTotal: 3,
      startDate: "2026-12-09",
      endDate: "2026-12-14",
      releaseDate: "2026-12-03",
      blockReference: "TAJ-BLK-201",
      status: "active",
      updatedByUserId: userIds.rooms,
    },
    {
      id: allocIds.tajDlxBlock,
      workspaceId: wsId,
      propertyId: propIds.taj,
      roomTypeId: rtIds.tajDeluxe,
      label: "Taj Deluxe Main Block",
      quantityTotal: 8,
      startDate: "2026-12-10",
      endDate: "2026-12-13",
      releaseDate: "2026-12-03",
      blockReference: "TAJ-BLK-202",
      status: "active",
      updatedByUserId: userIds.rooms,
    },
    {
      id: allocIds.araBlock,
      workspaceId: wsId,
      propertyId: propIds.aravalli,
      roomTypeId: rtIds.aravalliSuite,
      label: "Aravalli Family Suites Block",
      quantityTotal: 5,
      startDate: "2026-12-09",
      endDate: "2026-12-14",
      releaseDate: "2026-12-05",
      blockReference: "ARA-BLK-88",
      status: "active",
      updatedByUserId: userIds.rooms,
    },
  ]);

  // Accommodation requests
  const reqIds = {
    bhatia: "req-bhatia",
    desai: "req-desai",
    kavita: "req-kavita",
    friends: "req-friends",
  };

  await db.insert(accommodationRequests).values([
    {
      id: reqIds.bhatia,
      workspaceId: wsId,
      guestId: gIds.sunita,
      groupId: grpIds.bhatia,
      preferredPropertyId: propIds.taj,
      partySize: 2,
      checkInDate: "2026-12-10",
      checkOutDate: "2026-12-13",
      accessibleRequired: true,
      cotRequired: false,
      status: "fulfilled",
      ownerUserId: userIds.rooms,
      restrictedNotes: "Must be near main elevator for Sunita.",
      updatedByUserId: userIds.rooms,
    },
    {
      id: reqIds.desai,
      workspaceId: wsId,
      guestId: gIds.maya,
      groupId: grpIds.desai,
      preferredPropertyId: propIds.taj,
      partySize: 2,
      checkInDate: "2026-12-09",
      checkOutDate: "2026-12-13",
      accessibleRequired: false,
      cotRequired: true,
      status: "fulfilled",
      ownerUserId: userIds.rooms,
      restrictedNotes: "Baby crib/cot confirmed with parents.",
      updatedByUserId: userIds.rooms,
    },
    {
      id: reqIds.kavita,
      workspaceId: wsId,
      guestId: gIds.kavita,
      groupId: grpIds.nair,
      preferredPropertyId: propIds.taj,
      partySize: 1,
      checkInDate: "2026-12-11",
      checkOutDate: "2026-12-13",
      accessibleRequired: false,
      cotRequired: false,
      status: "needs_review",
      ownerUserId: userIds.rooms,
      updatedByUserId: userIds.rooms,
    },
    {
      id: reqIds.friends,
      workspaceId: wsId,
      guestId: gIds.siddharth,
      groupId: grpIds.singh,
      preferredPropertyId: propIds.aravalli,
      partySize: 2,
      checkInDate: "2026-12-10",
      checkOutDate: "2026-12-13",
      accessibleRequired: false,
      cotRequired: false,
      status: "options_proposed",
      ownerUserId: userIds.rooms,
      updatedByUserId: userIds.rooms,
    },
  ]);

  // Room assignments with explicit separation of assignment vs hotel confirmation
  const assignIds = {
    bhatia: "asg-bhatia",
    desai: "asg-desai",
  };

  await db.insert(roomAssignments).values([
    {
      id: assignIds.bhatia,
      workspaceId: wsId,
      allocationId: allocIds.tajAccBlock,
      requestId: reqIds.bhatia,
      label: "Room 204 · Bhatia Household",
      checkInDate: "2026-12-10",
      checkOutDate: "2026-12-13",
      partySize: 2,
      assignmentStatus: "assigned",
      hotelBookingStatus: "hotel_confirmed",
      stayProgress: "expected",
      confirmationReference: "TAJ-CNF-99412",
      confirmationSource: "Hotel email from Neha Rathore",
      confirmedAt: "2026-11-28T10:15:00Z",
      needsReconfirmation: false,
      notes: "Ground/2nd floor near elevator",
      assignedByUserId: userIds.rooms,
      updatedByUserId: userIds.rooms,
    },
    {
      id: assignIds.desai,
      workspaceId: wsId,
      allocationId: allocIds.araBlock,
      requestId: reqIds.desai,
      label: "Suite 102 · Desai Family",
      checkInDate: "2026-12-09",
      checkOutDate: "2026-12-13",
      partySize: 2,
      assignmentStatus: "assigned",
      hotelBookingStatus: "submitted",
      stayProgress: "expected",
      confirmationReference: null,
      confirmationSource: "Sent in batch #1 to Aravalli desk",
      needsReconfirmation: false,
      notes: "Baby cot requested",
      assignedByUserId: userIds.rooms,
      updatedByUserId: userIds.rooms,
    },
  ]);

  await db.insert(roomAssignmentGuests).values([
    {
      id: crypto.randomUUID(),
      workspaceId: wsId,
      assignmentId: assignIds.bhatia,
      guestId: gIds.sunita,
    },
    {
      id: crypto.randomUUID(),
      workspaceId: wsId,
      assignmentId: assignIds.bhatia,
      guestId: gIds.arvind,
    },
    {
      id: crypto.randomUUID(),
      workspaceId: wsId,
      assignmentId: assignIds.desai,
      guestId: gIds.maya,
    },
    {
      id: crypto.randomUUID(),
      workspaceId: wsId,
      assignmentId: assignIds.desai,
      guestId: gIds.dev,
    },
  ]);

  // Tasks (overdue, due today 2026-12-01, blocked, unassigned)
  await db.insert(tasks).values([
    {
      id: "tsk-1",
      workspaceId: wsId,
      eventId: evtIds.ceremony,
      propertyId: propIds.taj,
      title: "Send updated rooming handoff before Taj Dec 3 release",
      description: "Export approved rooming list (no internal notes) and get final confirmation numbers.",
      ownerUserId: userIds.rooms,
      dueDate: "2026-12-01",
      priority: "urgent",
      status: "in_progress",
      updatedByUserId: userIds.lead,
    },
    {
      id: "tsk-2",
      workspaceId: wsId,
      guestId: gIds.siddharth,
      title: "Confirm Siddharth Rao's ceremony & travel timing",
      description: "RSVP is still pending; verify whether he shares room with Tara Sen.",
      ownerUserId: userIds.family,
      dueDate: "2026-11-30",
      priority: "high",
      status: "not_started",
      updatedByUserId: userIds.lead,
    },
    {
      id: "tsk-3",
      workspaceId: wsId,
      eventId: evtIds.welcome,
      title: "Finalize airport shuttle manifest for Dec 10 arrivals",
      description: "Waiting on AI-471 flight confirmation from Bhatia household.",
      ownerUserId: userIds.dayof,
      dueDate: "2026-12-04",
      priority: "high",
      status: "blocked",
      updatedByUserId: userIds.dayof,
    },
    {
      id: "tsk-4",
      workspaceId: wsId,
      eventId: evtIds.sangeet,
      title: "Verify backup generator & stage audio check schedule",
      description: "Confirm tech check window with Taj Crystal Ballroom coordinator.",
      ownerUserId: null,
      dueDate: "2026-12-05",
      priority: "medium",
      status: "not_started",
      updatedByUserId: userIds.lead,
    },
  ]);

  await db.insert(auditEvents).values([
    {
      id: crypto.randomUUID(),
      workspaceId: wsId,
      actorUserId: userIds.lead,
      actorName: "Ananya Sharma",
      entityType: "workspace",
      entityId: wsId,
      action: "create",
      summary: "Initialized Meera & Rohan Wedding workspace with 4 events and 2 hotel blocks.",
      reversible: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      workspaceId: wsId,
      actorUserId: userIds.rooms,
      actorName: "Vikram Patel",
      entityType: "room_assignment",
      entityId: assignIds.bhatia,
      action: "confirm",
      summary: "Recorded Taj confirmation TAJ-CNF-99412 for Bhatia Household.",
      reversible: false,
      createdAt: new Date().toISOString(),
    },
  ]);

  await seedExtraOperationalData(wsId);

  return { seeded: true, message: "Seeded NuptialOS demo wedding workspace." };
}

if (require.main === module) {
  seedDatabase()
    .then((res) => {
      console.log(res.message);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
