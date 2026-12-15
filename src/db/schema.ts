import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface AttachmentItem {
  name: string;
  url: string;
}

// 1. users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull().default(''),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('client'), // 'freelancer' | 'client' | 'admin'
  status: text('status').notNull().default('active'), // 'active' | 'suspended'
  avatarUrl: text('avatar_url').notNull().default(''),
  organization: text('organization').notNull().default(''),
  bio: text('bio').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. freelancer_profiles
export const freelancerProfiles = pgTable('freelancer_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  professionalTitle: text('professional_title').notNull().default('Student Freelancer'),
  bio: text('bio').notNull().default(''),
  collegeName: text('college_name').notNull().default(''),
  department: text('department').notNull().default(''),
  academicYear: text('academic_year').notNull().default(''),
  studentIdNumber: text('student_id_number').notNull().default(''),
  experienceLevel: text('experience_level').notNull().default('Intermediate'), // Beginner | Intermediate | Advanced
  availability: text('availability').notNull().default('Available'), // Available | Part-Time | Busy
  startingPriceInr: integer('starting_price_inr').notNull().default(500),
  portfolioLinks: jsonb('portfolio_links').$type<string[]>().notNull().default([]),
  avgRating: real('avg_rating').notNull().default(0),
  reviewCount: integer('review_count').notNull().default(0),
  completedProjectsCount: integer('completed_projects_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. student_verifications
export const studentVerifications = pgTable('student_verifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  collegeName: text('college_name').notNull(),
  department: text('department').notNull(),
  academicYear: text('academic_year').notNull(),
  studentIdNumber: text('student_id_number').notNull(),
  idCardPath: text('id_card_path').notNull().default(''),
  idCardOriginalName: text('id_card_original_name').notNull().default(''),
  status: text('status').notNull().default('Pending'), // Pending | Verified | Rejected
  rejectionReason: text('rejection_reason').notNull().default(''),
  reviewedBy: integer('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. skills
export const skills = pgTable('skills', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. freelancer_skills
export const freelancerSkills = pgTable(
  'freelancer_skills',
  {
    id: serial('id').primaryKey(),
    freelancerProfileId: integer('freelancer_profile_id')
      .references(() => freelancerProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('freelancer_skill_unique_idx').on(table.freelancerProfileId, table.skillId)]
);

// 6. categories
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. services
export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'restrict' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  coverImage: text('cover_image').notNull().default(''),
  priceInr: integer('price_inr').notNull(),
  deliveryDays: integer('delivery_days').notNull(),
  revisionsIncluded: integer('revisions_included').notNull().default(2),
  deliverables: jsonb('deliverables').$type<string[]>().notNull().default([]),
  clientRequirements: text('client_requirements').notNull().default(''),
  status: text('status').notNull().default('published'), // published | unpublished | archived | hidden_by_admin
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 8. portfolios
export const portfolios = pgTable('portfolios', {
  id: serial('id').primaryKey(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('General'),
  imageUrl: text('image_url').notNull().default(''),
  projectUrl: text('project_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. jobs
export const jobs = pgTable('jobs', {
  id: serial('id').primaryKey(),
  clientId: integer('client_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'restrict' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  requiredSkills: jsonb('required_skills').$type<string[]>().notNull().default([]),
  budgetInr: integer('budget_inr').notNull(),
  deadline: text('deadline').notNull(), // YYYY-MM-DD
  attachments: jsonb('attachments').$type<AttachmentItem[]>().notNull().default([]),
  status: text('status').notNull().default('Open'), // Open | Assigned | Closed | Hidden
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 10. proposals
export const proposals = pgTable('proposals', {
  id: serial('id').primaryKey(),
  jobId: integer('job_id')
    .references(() => jobs.id, { onDelete: 'cascade' })
    .notNull(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  description: text('description').notNull(),
  quotedAmountInr: integer('quoted_amount_inr').notNull(),
  deliveryDays: integer('delivery_days').notNull(),
  portfolioLink: text('portfolio_link').notNull().default(''),
  status: text('status').notNull().default('Pending'), // Pending | Accepted | Rejected | Withdrawn
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 11. project_requests
export const projectRequests = pgTable('project_requests', {
  id: serial('id').primaryKey(),
  serviceId: integer('service_id')
    .references(() => services.id, { onDelete: 'cascade' })
    .notNull(),
  clientId: integer('client_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  requirements: text('requirements').notNull(),
  proposedBudgetInr: integer('proposed_budget_inr').notNull(),
  expectedDeadline: text('expected_deadline').notNull(), // YYYY-MM-DD
  revisedBudgetInr: integer('revised_budget_inr'),
  revisedDeadline: text('revised_deadline'),
  freelancerNote: text('freelancer_note').notNull().default(''),
  additionalInstructions: text('additional_instructions').notNull().default(''),
  attachments: jsonb('attachments').$type<AttachmentItem[]>().notNull().default([]),
  status: text('status').notNull().default('Pending'), // Pending | CounterOffered | Accepted | Rejected | Cancelled
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 12. projects
export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  projectCode: text('project_code').notNull().unique(),
  title: text('title').notNull(),
  clientId: integer('client_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  serviceId: integer('service_id').references(() => services.id, { onDelete: 'set null' }),
  jobId: integer('job_id').references(() => jobs.id, { onDelete: 'set null' }),
  proposalId: integer('proposal_id').references(() => proposals.id, { onDelete: 'set null' }),
  requestId: integer('request_id').references(() => projectRequests.id, { onDelete: 'set null' }),
  requirements: text('requirements').notNull(),
  agreedAmountInr: integer('agreed_amount_inr').notNull(),
  deadline: text('deadline').notNull(), // YYYY-MM-DD
  status: text('status').notNull().default('Accepted'), // Pending | Accepted | In Progress | Submitted | Revision Requested | Approved | Completed | Rejected | Cancelled
  attachments: jsonb('attachments').$type<AttachmentItem[]>().notNull().default([]),
  cancelRequestedBy: integer('cancel_requested_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 13. project_activities
export const projectActivities = pgTable('project_activities', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  actorId: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
  fromStatus: text('from_status').notNull().default(''),
  toStatus: text('to_status').notNull(),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 14. submissions
export const submissions = pgTable('submissions', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull().default(1),
  deliveryNotes: text('delivery_notes').notNull(),
  projectLinks: jsonb('project_links').$type<string[]>().notNull().default([]),
  files: jsonb('files').$type<AttachmentItem[]>().notNull().default([]),
  reviewStatus: text('review_status').notNull().default('Pending Review'), // Pending Review | Approved | Revision Requested
  revisionNotes: text('revision_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
});

// 15. conversations
export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  participantOneId: integer('participant_one_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  participantTwoId: integer('participant_two_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
  lastMessageAt: timestamp('last_message_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 16. messages
export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .references(() => conversations.id, { onDelete: 'cascade' })
    .notNull(),
  senderId: integer('sender_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  body: text('body').notNull(),
  attachmentName: text('attachment_name').notNull().default(''),
  attachmentUrl: text('attachment_url').notNull().default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 17. payments
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  transactionId: text('transaction_id').notNull().unique(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  clientId: integer('client_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amountInr: integer('amount_inr').notNull(),
  method: text('method').notNull(), // 'Simulated Online' | 'Direct Payment'
  status: text('status').notNull().default('Pending'), // Pending | Awaiting Confirmation | Paid | Failed | Cancelled
  referenceNote: text('reference_note').notNull().default(''),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 18. reviews
export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  clientId: integer('client_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  freelancerId: integer('freelancer_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  rating: integer('rating').notNull(), // 1-5
  comment: text('comment').notNull(),
  isHidden: boolean('is_hidden').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 19. notifications
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  linkPath: text('link_path').notNull().default('/'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 20. complaints
export const complaints = pgTable('complaints', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetUserId: integer('target_user_id').references(() => users.id, { onDelete: 'set null' }),
  projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
  category: text('category').notNull(), // Fraudulent profile | Inappropriate behaviour | Project dispute | Payment issue | Unsatisfactory work
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('Open'), // Open | Under Review | Resolved | Rejected
  resolutionNotes: text('resolution_notes').notNull().default(''),
  resolvedBy: integer('resolved_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  freelancerProfile: one(freelancerProfiles, {
    fields: [users.id],
    references: [freelancerProfiles.userId],
  }),
  verifications: many(studentVerifications),
  services: many(services),
  portfolios: many(portfolios),
  notifications: many(notifications),
}));

export const freelancerProfilesRelations = relations(freelancerProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [freelancerProfiles.userId],
    references: [users.id],
  }),
  skills: many(freelancerSkills),
}));

export const freelancerSkillsRelations = relations(freelancerSkills, ({ one }) => ({
  profile: one(freelancerProfiles, {
    fields: [freelancerSkills.freelancerProfileId],
    references: [freelancerProfiles.id],
  }),
  skill: one(skills, {
    fields: [freelancerSkills.skillId],
    references: [skills.id],
  }),
}));

export const servicesRelations = relations(services, ({ one }) => ({
  freelancer: one(users, {
    fields: [services.freelancerId],
    references: [users.id],
  }),
  category: one(categories, {
    fields: [services.categoryId],
    references: [categories.id],
  }),
}));
