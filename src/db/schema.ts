import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const nowIso = () => new Date().toISOString();

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)]
);

export const workspaces = sqliteTable(
  "workspaces",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    timezone: text("timezone").notNull().default("UTC"),
    weddingDate: text("wedding_date"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
    archivedAt: text("archived_at"),
  },
  (table) => [uniqueIndex("workspaces_slug_idx").on(table.slug)]
);

export const memberships = sqliteTable(
  "memberships",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", {
      enum: [
        "planning_lead",
        "family_coordinator",
        "accommodation_coordinator",
        "guest_helper",
        "day_of_coordinator",
        "viewer",
      ],
    }).notNull(),
    status: text("status", {
      enum: ["active", "invited", "revoked"],
    })
      .notNull()
      .default("active"),
    canViewContactDetails: integer("can_view_contact_details", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    canViewSensitiveNotes: integer("can_view_sensitive_notes", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    canViewRoomRates: integer("can_view_room_rates", { mode: "boolean" })
      .notNull()
      .default(false),
    canExportData: integer("can_export_data", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [
    uniqueIndex("memberships_ws_user_idx").on(table.workspaceId, table.userId),
  ]
);

export const invitations = sqliteTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role", {
      enum: [
        "planning_lead",
        "family_coordinator",
        "accommodation_coordinator",
        "guest_helper",
        "day_of_coordinator",
        "viewer",
      ],
    }).notNull(),
    tokenHash: text("token_hash").notNull(),
    invitedByUserId: text("invited_by_user_id")
      .notNull()
      .references(() => users.id),
    expiresAt: text("expires_at").notNull(),
    acceptedAt: text("accepted_at"),
    revokedAt: text("revoked_at"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("invitations_ws_idx").on(table.workspaceId)]
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activeWorkspaceId: text("active_workspace_id").references(
      () => workspaces.id,
      { onDelete: "set null" }
    ),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    revokedAt: text("revoked_at"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
  },
  (table) => [uniqueIndex("sessions_token_idx").on(table.tokenHash)]
);

export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startAt: text("start_at").notNull(),
    endAt: text("end_at"),
    timezone: text("timezone").notNull(),
    venueName: text("venue_name"),
    address: text("address"),
    status: text("status", {
      enum: ["draft", "confirmed", "completed", "cancelled"],
    })
      .notNull()
      .default("confirmed"),
    audienceNotes: text("audience_notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
    archivedAt: text("archived_at"),
  },
  (table) => [index("events_ws_idx").on(table.workspaceId)]
);

export const guestGroups = sqliteTable(
  "guest_groups",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    notes: text("notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
    archivedAt: text("archived_at"),
  },
  (table) => [index("guest_groups_ws_idx").on(table.workspaceId)]
);

export const guests = sqliteTable(
  "guests",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    groupId: text("group_id").references(() => guestGroups.id, {
      onDelete: "set null",
    }),
    displayName: text("display_name").notNull(),
    preferredName: text("preferred_name"),
    phone: text("phone"),
    email: text("email"),
    preferredChannel: text("preferred_channel", {
      enum: ["whatsapp", "phone", "sms", "email"],
    })
      .notNull()
      .default("whatsapp"),
    locale: text("locale").default("en"),
    side: text("side", {
      enum: ["bride", "groom", "shared", "vendor"],
    })
      .notNull()
      .default("shared"),
    arrivalDate: text("arrival_date"),
    departureDate: text("departure_date"),
    accommodationNeeded: integer("accommodation_needed", { mode: "boolean" })
      .notNull()
      .default(false),
    accessibilityNeedFlag: integer("accessibility_need_flag", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    dietaryNeedFlag: integer("dietary_need_flag", { mode: "boolean" })
      .notNull()
      .default(false),
    restrictedNotes: text("restricted_notes"),
    publicNotes: text("public_notes"),
    mergedIntoGuestId: text("merged_into_guest_id"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
    archivedAt: text("archived_at"),
  },
  (table) => [index("guests_ws_idx").on(table.workspaceId)]
);

export const rsvps = sqliteTable(
  "rsvps",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    responseState: text("response_state", {
      enum: ["pending", "attending", "declined", "tentative"],
    })
      .notNull()
      .default("pending"),
    partyCount: integer("party_count").notNull().default(1),
    responseSource: text("response_source").default("coordinator"),
    notes: text("notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [
    uniqueIndex("rsvps_guest_event_idx").on(table.guestId, table.eventId),
    index("rsvps_ws_idx").on(table.workspaceId),
  ]
);

export const properties = sqliteTable(
  "properties",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: text("address"),
    contactName: text("contact_name"),
    contactPhone: text("contact_phone"),
    contactEmail: text("contact_email"),
    checkInTime: text("check_in_time").default("15:00"),
    checkOutTime: text("check_out_time").default("11:00"),
    bookingDeadline: text("booking_deadline"),
    cancellationTerms: text("cancellation_terms"),
    notes: text("notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
    archivedAt: text("archived_at"),
  },
  (table) => [index("properties_ws_idx").on(table.workspaceId)]
);

export const roomTypes = sqliteTable(
  "room_types",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    propertyId: text("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    maxOccupancy: integer("max_occupancy").notNull().default(2),
    accessible: integer("accessible", { mode: "boolean" })
      .notNull()
      .default(false),
    cotAvailable: integer("cot_available", { mode: "boolean" })
      .notNull()
      .default(false),
    amenities: text("amenities"),
    ratePerNightCents: integer("rate_per_night_cents"),
    currency: text("currency").default("USD"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("room_types_prop_idx").on(table.propertyId)]
);

export const roomAllocations = sqliteTable(
  "room_allocations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    propertyId: text("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    roomTypeId: text("room_type_id")
      .notNull()
      .references(() => roomTypes.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    quantityTotal: integer("quantity_total").notNull().default(1),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    releaseDate: text("release_date"),
    blockReference: text("block_reference"),
    status: text("status", {
      enum: ["active", "released", "closed"],
    })
      .notNull()
      .default("active"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("allocations_ws_idx").on(table.workspaceId)]
);

export const accommodationRequests = sqliteTable(
  "accommodation_requests",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id, { onDelete: "cascade" }),
    groupId: text("group_id").references(() => guestGroups.id, {
      onDelete: "set null",
    }),
    preferredPropertyId: text("preferred_property_id").references(
      () => properties.id,
      { onDelete: "set null" }
    ),
    partySize: integer("party_size").notNull().default(1),
    checkInDate: text("check_in_date").notNull(),
    checkOutDate: text("check_out_date").notNull(),
    accessibleRequired: integer("accessible_required", { mode: "boolean" })
      .notNull()
      .default(false),
    cotRequired: integer("cot_required", { mode: "boolean" })
      .notNull()
      .default(false),
    status: text("status", {
      enum: [
        "needs_review",
        "options_proposed",
        "accepted",
        "fulfilled",
        "not_needed",
        "cancelled",
      ],
    })
      .notNull()
      .default("needs_review"),
    ownerUserId: text("owner_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    restrictedNotes: text("restricted_notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("accomm_req_ws_idx").on(table.workspaceId)]
);

export const roomAssignments = sqliteTable(
  "room_assignments",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    allocationId: text("allocation_id")
      .notNull()
      .references(() => roomAllocations.id, { onDelete: "cascade" }),
    requestId: text("request_id").references(() => accommodationRequests.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    checkInDate: text("check_in_date").notNull(),
    checkOutDate: text("check_out_date").notNull(),
    partySize: integer("party_size").notNull().default(1),
    assignmentStatus: text("assignment_status", {
      enum: ["draft", "assigned", "released", "cancelled"],
    })
      .notNull()
      .default("assigned"),
    hotelBookingStatus: text("hotel_booking_status", {
      enum: [
        "not_submitted",
        "submitted",
        "hotel_confirmed",
        "hotel_declined",
        "changed",
        "unknown",
      ],
    })
      .notNull()
      .default("not_submitted"),
    stayProgress: text("stay_progress", {
      enum: ["expected", "checked_in", "checked_out", "no_show"],
    })
      .notNull()
      .default("expected"),
    confirmationReference: text("confirmation_reference"),
    confirmationSource: text("confirmation_source"),
    confirmedAt: text("confirmed_at"),
    overrideReason: text("override_reason"),
    needsReconfirmation: integer("needs_reconfirmation", { mode: "boolean" })
      .notNull()
      .default(false),
    notes: text("notes"),
    version: integer("version").notNull().default(1),
    assignedByUserId: text("assigned_by_user_id").references(() => users.id),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [
    index("room_assign_ws_idx").on(table.workspaceId),
    index("room_assign_alloc_idx").on(table.allocationId),
  ]
);

export const roomAssignmentGuests = sqliteTable(
  "room_assignment_guests",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => roomAssignments.id, { onDelete: "cascade" }),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
  },
  (table) => [
    uniqueIndex("rag_assign_guest_idx").on(table.assignmentId, table.guestId),
    index("rag_guest_idx").on(table.guestId),
  ]
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    eventId: text("event_id").references(() => events.id, {
      onDelete: "set null",
    }),
    guestId: text("guest_id").references(() => guests.id, {
      onDelete: "set null",
    }),
    propertyId: text("property_id").references(() => properties.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    ownerUserId: text("owner_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    dueDate: text("due_date"),
    priority: text("priority", {
      enum: ["low", "medium", "high", "urgent"],
    })
      .notNull()
      .default("medium"),
    status: text("status", {
      enum: ["not_started", "in_progress", "done", "blocked", "cancelled"],
    })
      .notNull()
      .default("not_started"),
    blockedByTaskId: text("blocked_by_task_id"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
    archivedAt: text("archived_at"),
  },
  (table) => [index("tasks_ws_idx").on(table.workspaceId)]
);

export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    actorName: text("actor_name").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    summary: text("summary").notNull(),
    beforeSnapshot: text("before_snapshot"),
    afterSnapshot: text("after_snapshot"),
    reversible: integer("reversible", { mode: "boolean" })
      .notNull()
      .default(false),
    undoneAt: text("undone_at"),
    createdAt: text("created_at").notNull().$defaultFn(() => sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("audit_ws_created_idx").on(table.workspaceId, table.createdAt),
    index("audit_entity_idx").on(table.entityType, table.entityId),
  ]
);

export const idempotencyKeys = sqliteTable(
  "idempotency_keys",
  {
    key: text("key").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    userId: text("user_id").notNull(),
    route: text("route").notNull(),
    responseStatus: integer("response_status").notNull(),
    responseBody: text("response_body").notNull(),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
  }
);

export const communicationActivities = sqliteTable(
  "communication_activities",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    guestId: text("guest_id").references(() => guests.id, {
      onDelete: "set null",
    }),
    eventId: text("event_id").references(() => events.id, {
      onDelete: "set null",
    }),
    channel: text("channel", {
      enum: ["whatsapp", "phone", "sms", "email"],
    })
      .notNull()
      .default("whatsapp"),
    purpose: text("purpose").notNull(),
    templateName: text("template_name"),
    messageDraft: text("message_draft"),
    status: text("status", {
      enum: [
        "draft",
        "ready",
        "sent_or_called",
        "delivery_failed",
        "response_received",
        "follow_up_due",
        "closed",
      ],
    })
      .notNull()
      .default("ready"),
    outcome: text("outcome", {
      enum: [
        "pending",
        "reached",
        "voicemail",
        "no_answer",
        "wrong_number",
        "declined",
        "sent",
        "other",
      ],
    })
      .notNull()
      .default("pending"),
    ownerUserId: text("owner_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    dueDate: text("due_date"),
    nextAction: text("next_action"),
    notes: text("notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("comms_ws_idx").on(table.workspaceId)]
);

export const scheduleItems = sqliteTable(
  "schedule_items",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startAt: text("start_at").notNull(),
    endAt: text("end_at"),
    location: text("location"),
    ownerUserId: text("owner_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    supportingNotes: text("supporting_notes"),
    setupRequirements: text("setup_requirements"),
    contingencyNotes: text("contingency_notes"),
    status: text("status", {
      enum: ["pending", "ready", "in_progress", "completed", "delayed"],
    })
      .notNull()
      .default("pending"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("schedule_ws_idx").on(table.workspaceId)]
);

export const incidents = sqliteTable(
  "incidents",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    eventId: text("event_id").references(() => events.id, {
      onDelete: "set null",
    }),
    guestId: text("guest_id").references(() => guests.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    severity: text("severity", {
      enum: ["low", "medium", "high", "critical"],
    })
      .notNull()
      .default("medium"),
    status: text("status", {
      enum: ["open", "in_progress", "resolved"],
    })
      .notNull()
      .default("open"),
    ownerUserId: text("owner_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    description: text("description"),
    nextUpdateAt: text("next_update_at"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("incidents_ws_idx").on(table.workspaceId)]
);

export const vendors = sqliteTable(
  "vendors",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", {
      enum: [
        "venue",
        "catering",
        "decor",
        "photography",
        "music",
        "transport",
        "hospitality",
        "other",
      ],
    })
      .notNull()
      .default("other"),
    contactName: text("contact_name"),
    contactPhone: text("contact_phone"),
    contactEmail: text("contact_email"),
    agreementStatus: text("agreement_status", {
      enum: ["quoted", "contracted", "deposit_paid", "settled", "disputed"],
    })
      .notNull()
      .default("quoted"),
    plannedAmountCents: integer("planned_amount_cents").notNull().default(0),
    dueAmountCents: integer("due_amount_cents").notNull().default(0),
    paidAmountCents: integer("paid_amount_cents").notNull().default(0),
    currency: text("currency").notNull().default("INR"),
    dueDate: text("due_date"),
    notes: text("notes"),
    version: integer("version").notNull().default(1),
    updatedByUserId: text("updated_by_user_id").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso),
  },
  (table) => [index("vendors_ws_idx").on(table.workspaceId)]
);

