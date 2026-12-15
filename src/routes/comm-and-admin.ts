import { Router } from 'express';
import { and, desc, eq, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  complaints,
  conversations,
  freelancerProfiles,
  jobs,
  messages,
  notifications,
  payments,
  projectActivities,
  projectRequests,
  projects,
  proposals,
  reviews,
  services,
  studentVerifications,
  users,
} from '../db/schema.ts';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.ts';
import {
  createNotification,
  findOrCreateConversation,
  recalculateFreelancerStats,
} from '../db/helpers.ts';
import { sanitizeUrl } from '../lib/security.ts';

const router = Router();

// ==================== MESSAGING (FR-20) ====================

router.get('/conversations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const convs = await db
      .select()
      .from(conversations)
      .where(or(eq(conversations.participantOneId, me.id), eq(conversations.participantTwoId, me.id)))
      .orderBy(desc(conversations.lastMessageAt));

    const [allUsers, allMessages, allProjects] = await Promise.all([
      db.select({ id: users.id, fullName: users.fullName, role: users.role, avatarUrl: users.avatarUrl, organization: users.organization }).from(users),
      db.select().from(messages).orderBy(desc(messages.createdAt)),
      db.select({ id: projects.id, title: projects.title, projectCode: projects.projectCode }).from(projects),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const projMap = new Map(allProjects.map((p) => [p.id, p]));

    const enriched = convs.map((c) => {
      const otherId = c.participantOneId === me.id ? c.participantTwoId : c.participantOneId;
      const convMsgs = allMessages.filter((m) => m.conversationId === c.id);
      const lastMsg = convMsgs[0] || null;
      const unreadCount = convMsgs.filter((m) => m.senderId !== me.id && !m.isRead).length;
      const otherUser = userMap.get(otherId);
      const proj = c.projectId ? projMap.get(c.projectId) : null;
      return {
        ...c,
        otherUser: otherUser || { id: otherId, fullName: 'User', role: 'client', avatarUrl: '', organization: '' },
        projectTitle: proj?.title || null,
        projectCode: proj?.projectCode || null,
        lastMessage: lastMsg ? lastMsg.body : '',
        lastMessageSenderId: lastMsg?.senderId || null,
        unreadCount,
      };
    });

    const totalUnread = enriched.reduce((sum, c) => sum + c.unreadCount, 0);
    return res.json({ conversations: enriched, totalUnread });
  } catch (err) {
    console.error('List conversations error:', err);
    return res.status(500).json({ error: 'Failed to load conversations.' });
  }
});

router.post('/conversations/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const targetUserId = Number(req.body.targetUserId);
    const projectId = req.body.projectId ? Number(req.body.projectId) : null;
    if (!Number.isInteger(targetUserId) || targetUserId === me.id) {
      return res.status(400).json({ error: 'Invalid conversation recipient.' });
    }
    const target = await db.select({ id: users.id }).from(users).where(eq(users.id, targetUserId)).limit(1);
    if (!target.length) return res.status(404).json({ error: 'Recipient not found.' });

    const conv = await findOrCreateConversation(me.id, targetUserId, projectId);
    return res.status(201).json({ conversation: conv });
  } catch (err) {
    console.error('Start conversation error:', err);
    return res.status(500).json({ error: 'Failed to start conversation.' });
  }
});

router.get('/conversations/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const convId = Number(req.params.id);
    const me = req.currentUser!;
    const convRows = await db.select().from(conversations).where(eq(conversations.id, convId)).limit(1);
    const conv = convRows[0];
    if (!conv || (conv.participantOneId !== me.id && conv.participantTwoId !== me.id)) {
      return res.status(403).json({ error: 'You are not a participant in this conversation.' });
    }

    // Mark incoming messages read
    await db
      .update(messages)
      .set({ isRead: true })
      .where(and(eq(messages.conversationId, convId), ne(messages.senderId, me.id), eq(messages.isRead, false)));

    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, convId))
      .orderBy(messages.createdAt);

    return res.json({ messages: rows });
  } catch (err) {
    console.error('Get messages error:', err);
    return res.status(500).json({ error: 'Failed to load messages.' });
  }
});

router.post('/conversations/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const convId = Number(req.params.id);
    const me = req.currentUser!;
    const convRows = await db.select().from(conversations).where(eq(conversations.id, convId)).limit(1);
    const conv = convRows[0];
    if (!conv || (conv.participantOneId !== me.id && conv.participantTwoId !== me.id)) {
      return res.status(403).json({ error: 'You are not a participant in this conversation.' });
    }

    const body = String(req.body.body || '').trim();
    const attachmentName = String(req.body.attachmentName || '').trim();
    const attachmentUrl = sanitizeUrl(req.body.attachmentUrl);

    if (!body && !attachmentUrl) {
      return res.status(400).json({ error: 'Message text or attachment is required.' });
    }

    const [created] = await db
      .insert(messages)
      .values({
        conversationId: convId,
        senderId: me.id,
        body: body || `Shared file: ${attachmentName}`,
        attachmentName,
        attachmentUrl,
        isRead: false,
      })
      .returning();

    await db
      .update(conversations)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversations.id, convId));

    const recipientId = conv.participantOneId === me.id ? conv.participantTwoId : conv.participantOneId;
    await createNotification(
      recipientId,
      'new_message',
      `New message from ${me.fullName}`,
      (body || attachmentName).slice(0, 90),
      '/messages'
    );

    return res.status(201).json({ message: created });
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).json({ error: 'Failed to send message.' });
  }
});

// ==================== NOTIFICATIONS (FR-25) ====================

router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.currentUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    return res.json({ notifications: rows });
  } catch (err) {
    console.error('Notifications error:', err);
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.currentUser!.id)));
    return res.json({ success: true });
  } catch (err) {
    console.error('Mark notification read error:', err);
    return res.status(500).json({ error: 'Failed to mark notification read.' });
  }
});

router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.currentUser!.id));
    return res.json({ success: true });
  } catch (err) {
    console.error('Mark all read error:', err);
    return res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

// ==================== COMPLAINTS (FR-29) ====================

router.post('/complaints', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { category, subject, description, targetUserId, projectId } = req.body;
    const allowedCategories = [
      'Fraudulent profile',
      'Inappropriate behaviour',
      'Project dispute',
      'Payment issue',
      'Unsatisfactory work',
    ];
    if (!allowedCategories.includes(category)) {
      return res.status(400).json({ error: 'Please select a valid complaint category.' });
    }
    if (!subject?.trim() || !description?.trim()) {
      return res.status(400).json({ error: 'Subject and detailed description are required.' });
    }

    const [created] = await db
      .insert(complaints)
      .values({
        reporterId: req.currentUser!.id,
        targetUserId: targetUserId ? Number(targetUserId) : null,
        projectId: projectId ? Number(projectId) : null,
        category,
        subject: subject.trim(),
        description: description.trim(),
        status: 'Open',
      })
      .returning();

    const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'));
    for (const a of admins) {
      await createNotification(
        a.id,
        'new_complaint',
        `New ${category} Report`,
        `${req.currentUser!.fullName} filed a complaint: "${subject.trim()}".`,
        '/admin/complaints'
      );
    }

    return res.status(201).json({ complaint: created });
  } catch (err) {
    console.error('Submit complaint error:', err);
    return res.status(500).json({ error: 'Failed to submit complaint.' });
  }
});

router.get('/my/complaints', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(complaints)
      .where(eq(complaints.reporterId, req.currentUser!.id))
      .orderBy(desc(complaints.createdAt));
    return res.json({ complaints: rows });
  } catch (err) {
    console.error('My complaints error:', err);
    return res.status(500).json({ error: 'Failed to load complaints.' });
  }
});

// ==================== ROLE DASHBOARDS (Section 15) ====================

router.get('/dashboard/freelancer', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const [myProjects, myRequests, myServices, myPayments, profRows, myConvs, myNotifs] = await Promise.all([
      db.select().from(projects).where(eq(projects.freelancerId, me.id)).orderBy(desc(projects.updatedAt)),
      db.select().from(projectRequests).where(eq(projectRequests.freelancerId, me.id)),
      db.select().from(services).where(eq(services.freelancerId, me.id)),
      db.select().from(payments).where(eq(payments.freelancerId, me.id)),
      db.select().from(freelancerProfiles).where(eq(freelancerProfiles.userId, me.id)).limit(1),
      db.select().from(conversations).where(or(eq(conversations.participantOneId, me.id), eq(conversations.participantTwoId, me.id))).orderBy(desc(conversations.lastMessageAt)).limit(4),
      db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)).limit(6),
    ]);

    const totalEarningsInr = myPayments.filter((p) => p.status === 'Paid').reduce((sum, p) => sum + p.amountInr, 0);
    const activeStatuses = ['Accepted', 'In Progress', 'Submitted', 'Revision Requested', 'Approved'];
    const activeProjects = myProjects.filter((p) => activeStatuses.includes(p.status)).length;
    const completedProjects = myProjects.filter((p) => p.status === 'Completed').length;
    const pendingRequests = myRequests.filter((r) => ['Pending', 'CounterOffered'].includes(r.status)).length;
    const publishedServices = myServices.filter((s) => s.status === 'published').length;

    const allUsers = await db.select({ id: users.id, fullName: users.fullName }).from(users);
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));

    const recentMessages = [];
    for (const c of myConvs) {
      const last = await db.select().from(messages).where(eq(messages.conversationId, c.id)).orderBy(desc(messages.createdAt)).limit(1);
      if (last[0]) {
        const otherId = c.participantOneId === me.id ? c.participantTwoId : c.participantOneId;
        recentMessages.push({
          conversationId: c.id,
          otherName: userMap.get(otherId) || 'Client',
          body: last[0].body,
          createdAt: last[0].createdAt,
        });
      }
    }

    return res.json({
      stats: {
        totalEarningsInr,
        activeProjects,
        completedProjects,
        pendingRequests,
        publishedServices,
        avgRating: profRows[0]?.avgRating || 0,
        reviewCount: profRows[0]?.reviewCount || 0,
      },
      recentProjects: myProjects.slice(0, 5).map((p) => ({
        ...p,
        clientName: userMap.get(p.clientId) || 'Client',
      })),
      recentMessages,
      recentActivity: myNotifs,
    });
  } catch (err) {
    console.error('Freelancer dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load freelancer dashboard.' });
  }
});

router.get('/dashboard/client', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const [myProjects, myRequests, myJobs, myPayments, myConvs] = await Promise.all([
      db.select().from(projects).where(eq(projects.clientId, me.id)).orderBy(desc(projects.updatedAt)),
      db.select().from(projectRequests).where(eq(projectRequests.clientId, me.id)),
      db.select().from(jobs).where(eq(jobs.clientId, me.id)),
      db.select().from(payments).where(eq(payments.clientId, me.id)),
      db.select().from(conversations).where(or(eq(conversations.participantOneId, me.id), eq(conversations.participantTwoId, me.id))).orderBy(desc(conversations.lastMessageAt)).limit(4),
    ]);

    const myJobIds = myJobs.map((j) => j.id);
    const allProps = myJobIds.length ? await db.select().from(proposals) : [];
    const receivedProposals = allProps.filter((p) => myJobIds.includes(p.jobId) && p.status === 'Pending').length;

    const totalSpendingInr = myPayments.filter((p) => p.status === 'Paid').reduce((sum, p) => sum + p.amountInr, 0);
    const activeStatuses = ['Accepted', 'In Progress', 'Submitted', 'Revision Requested', 'Approved'];

    const allUsers = await db.select({ id: users.id, fullName: users.fullName }).from(users);
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));

    const recentMessages = [];
    for (const c of myConvs) {
      const last = await db.select().from(messages).where(eq(messages.conversationId, c.id)).orderBy(desc(messages.createdAt)).limit(1);
      if (last[0]) {
        const otherId = c.participantOneId === me.id ? c.participantTwoId : c.participantOneId;
        recentMessages.push({
          conversationId: c.id,
          otherName: userMap.get(otherId) || 'Freelancer',
          body: last[0].body,
          createdAt: last[0].createdAt,
        });
      }
    }

    return res.json({
      stats: {
        activeProjects: myProjects.filter((p) => activeStatuses.includes(p.status)).length,
        completedProjects: myProjects.filter((p) => p.status === 'Completed').length,
        totalSpendingInr,
        pendingRequests: myRequests.filter((r) => ['Pending', 'CounterOffered'].includes(r.status)).length,
        postedJobs: myJobs.length,
        receivedProposals,
      },
      recentProjects: myProjects.slice(0, 5).map((p) => ({
        ...p,
        freelancerName: userMap.get(p.freelancerId) || 'Freelancer',
      })),
      recentMessages,
    });
  } catch (err) {
    console.error('Client dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load client dashboard.' });
  }
});

// ==================== ADMIN MANAGEMENT MODULE (FR-26..FR-29) ====================

router.get('/dashboard/admin', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allUsers, allVers, allProjects, allPayments, allComplaints, recentActs] = await Promise.all([
      db.select().from(users),
      db.select().from(studentVerifications).orderBy(desc(studentVerifications.createdAt)),
      db.select().from(projects),
      db.select().from(payments),
      db.select().from(complaints),
      db.select().from(projectActivities).orderBy(desc(projectActivities.createdAt)).limit(10),
    ]);

    const latestVerMap = new Map<number, string>();
    for (const v of allVers) {
      if (!latestVerMap.has(v.userId)) latestVerMap.set(v.userId, v.status);
    }
    const pendingVerifications = Array.from(latestVerMap.values()).filter((s) => s === 'Pending').length;
    const activeStatuses = ['Accepted', 'In Progress', 'Submitted', 'Revision Requested', 'Approved'];
    const totalTransactionValueInr = allPayments
      .filter((p) => ['Paid', 'Awaiting Confirmation'].includes(p.status))
      .reduce((sum, p) => sum + p.amountInr, 0);

    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));
    const projMap = new Map(allProjects.map((p) => [p.id, p.title]));

    return res.json({
      stats: {
        totalUsers: allUsers.length,
        totalFreelancers: allUsers.filter((u) => u.role === 'freelancer').length,
        totalClients: allUsers.filter((u) => u.role === 'client').length,
        pendingVerifications,
        activeProjects: allProjects.filter((p) => activeStatuses.includes(p.status)).length,
        completedProjects: allProjects.filter((p) => p.status === 'Completed').length,
        totalTransactionValueInr,
        openComplaints: allComplaints.filter((c) => ['Open', 'Under Review'].includes(c.status)).length,
      },
      recentActivity: recentActs.map((a) => ({
        ...a,
        actorName: a.actorId ? userMap.get(a.actorId) || 'User' : 'System',
        projectTitle: projMap.get(a.projectId) || 'Project',
      })),
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load admin metrics.' });
  }
});

// FR-26: User Management
router.get('/admin/users', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const [allUsers, allVers] = await Promise.all([
      db.select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        status: users.status,
        organization: users.organization,
        createdAt: users.createdAt,
      }).from(users).orderBy(desc(users.createdAt)),
      db.select().from(studentVerifications).orderBy(desc(studentVerifications.createdAt)),
    ]);

    const verMap = new Map<number, string>();
    for (const v of allVers) {
      if (!verMap.has(v.userId)) verMap.set(v.userId, v.status);
    }

    return res.json({
      users: allUsers.map((u) => ({
        ...u,
        verificationStatus: u.role === 'freelancer' ? verMap.get(u.id) || 'Not Submitted' : 'N/A',
      })),
    });
  } catch (err) {
    console.error('Admin users error:', err);
    return res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

router.patch('/admin/users/:id/status', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.currentUser!.id) {
      return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    }
    const nextStatus = req.body.status === 'suspended' ? 'suspended' : 'active';
    await db.update(users).set({ status: nextStatus, updatedAt: new Date() }).where(eq(users.id, id));
    return res.json({ success: true, status: nextStatus });
  } catch (err) {
    console.error('Update user status error:', err);
    return res.status(500).json({ error: 'Failed to update user status.' });
  }
});

// FR-27: Student Verification Queue
router.get('/admin/verifications', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allVers, allUsers] = await Promise.all([
      db.select().from(studentVerifications).orderBy(desc(studentVerifications.createdAt)),
      db.select({ id: users.id, fullName: users.fullName, email: users.email, phone: users.phone }).from(users),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    return res.json({
      verifications: allVers.map((v) => ({
        ...v,
        studentName: userMap.get(v.userId)?.fullName || 'Student',
        studentEmail: userMap.get(v.userId)?.email || '',
        studentPhone: userMap.get(v.userId)?.phone || '',
      })),
    });
  } catch (err) {
    console.error('Admin verifications error:', err);
    return res.status(500).json({ error: 'Failed to load verification requests.' });
  }
});

router.patch('/admin/verifications/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { decision, rejectionReason } = req.body;
    const rows = await db.select().from(studentVerifications).where(eq(studentVerifications.id, id)).limit(1);
    const ver = rows[0];
    if (!ver) return res.status(404).json({ error: 'Verification request not found.' });

    if (decision === 'approve') {
      await db
        .update(studentVerifications)
        .set({
          status: 'Verified',
          rejectionReason: '',
          reviewedBy: req.currentUser!.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(studentVerifications.id, id));

      await createNotification(
        ver.userId,
        'verification_approved',
        'Student Account Verified',
        'Your college ID has been approved! You can now publish services, apply to jobs, and accept projects.',
        '/freelancer/services'
      );
      return res.json({ success: true, status: 'Verified' });
    }

    if (decision === 'reject') {
      if (!rejectionReason?.trim()) {
        return res.status(400).json({ error: 'Please provide a rejection reason.' });
      }
      await db
        .update(studentVerifications)
        .set({
          status: 'Rejected',
          rejectionReason: rejectionReason.trim(),
          reviewedBy: req.currentUser!.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(studentVerifications.id, id));

      await createNotification(
        ver.userId,
        'verification_rejected',
        'Student Verification Needs Attention',
        `Your verification was rejected: ${rejectionReason.trim()}. Please upload updated details.`,
        '/freelancer/verification'
      );
      return res.json({ success: true, status: 'Rejected' });
    }

    return res.status(400).json({ error: 'Invalid verification decision.' });
  } catch (err) {
    console.error('Review verification error:', err);
    return res.status(500).json({ error: 'Failed to process verification.' });
  }
});

// FR-28: Content Management (Services, Categories, Jobs, Reviews)
router.get('/admin/services', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allServices, allUsers, allCats] = await Promise.all([
      db.select().from(services).orderBy(desc(services.createdAt)),
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      db.select().from(categories),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    return res.json({
      services: allServices.map((s) => ({
        ...s,
        freelancerName: userMap.get(s.freelancerId) || 'Freelancer',
        categoryName: catMap.get(s.categoryId) || 'Other',
      })),
    });
  } catch (err) {
    console.error('Admin services error:', err);
    return res.status(500).json({ error: 'Failed to load services.' });
  }
});

router.patch('/admin/services/:id/moderate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const nextStatus = req.body.status === 'hidden_by_admin' ? 'hidden_by_admin' : 'published';
    await db.update(services).set({ status: nextStatus, updatedAt: new Date() }).where(eq(services.id, id));
    return res.json({ success: true, status: nextStatus });
  } catch (err) {
    console.error('Moderate service error:', err);
    return res.status(500).json({ error: 'Failed to moderate service.' });
  }
});

router.get('/admin/categories', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(categories.name);
    return res.json({ categories: rows });
  } catch (err) {
    console.error('Admin categories error:', err);
    return res.status(500).json({ error: 'Failed to load categories.' });
  }
});

router.post('/admin/categories', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Category name is required.' });
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const [created] = await db
      .insert(categories)
      .values({ name: name.trim(), slug, description: (description || '').trim(), isActive: true })
      .returning();
    return res.status(201).json({ category: created });
  } catch (err: any) {
    console.error('Create category error:', err);
    return res.status(400).json({ error: 'Category name already exists or is invalid.' });
  }
});

router.patch('/admin/categories/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Category not found.' });
    const [updated] = await db
      .update(categories)
      .set({
        name: req.body.name !== undefined ? String(req.body.name).trim() : rows[0].name,
        description: req.body.description !== undefined ? String(req.body.description).trim() : rows[0].description,
        isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : rows[0].isActive,
      })
      .where(eq(categories.id, id))
      .returning();
    return res.json({ category: updated });
  } catch (err) {
    console.error('Update category error:', err);
    return res.status(500).json({ error: 'Failed to update category.' });
  }
});

router.get('/admin/jobs', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allJobs, allUsers, allCats] = await Promise.all([
      db.select().from(jobs).orderBy(desc(jobs.createdAt)),
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      db.select().from(categories),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    return res.json({
      jobs: allJobs.map((j) => ({
        ...j,
        clientName: userMap.get(j.clientId) || 'Client',
        categoryName: catMap.get(j.categoryId) || 'Other',
      })),
    });
  } catch (err) {
    console.error('Admin jobs error:', err);
    return res.status(500).json({ error: 'Failed to load jobs.' });
  }
});

router.patch('/admin/jobs/:id/moderate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const allowed = ['Open', 'Closed', 'Hidden'];
    if (!allowed.includes(req.body.status)) {
      return res.status(400).json({ error: 'Invalid job status.' });
    }
    await db.update(jobs).set({ status: req.body.status, updatedAt: new Date() }).where(eq(jobs.id, id));
    return res.json({ success: true });
  } catch (err) {
    console.error('Moderate job error:', err);
    return res.status(500).json({ error: 'Failed to moderate job.' });
  }
});

router.get('/admin/reviews', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allReviews, allUsers, allProjects] = await Promise.all([
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      db.select({ id: projects.id, title: projects.title }).from(projects),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));
    const projMap = new Map(allProjects.map((p) => [p.id, p.title]));
    return res.json({
      reviews: allReviews.map((r) => ({
        ...r,
        clientName: userMap.get(r.clientId) || 'Client',
        freelancerName: userMap.get(r.freelancerId) || 'Freelancer',
        projectTitle: projMap.get(r.projectId) || 'Project',
      })),
    });
  } catch (err) {
    console.error('Admin reviews error:', err);
    return res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

router.patch('/admin/reviews/:id/moderate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Review not found.' });
    const isHidden = Boolean(req.body.isHidden);
    await db.update(reviews).set({ isHidden }).where(eq(reviews.id, id));
    await recalculateFreelancerStats(rows[0].freelancerId);
    return res.json({ success: true, isHidden });
  } catch (err) {
    console.error('Moderate review error:', err);
    return res.status(500).json({ error: 'Failed to update review visibility.' });
  }
});

// FR-29: Admin Complaint Management
router.get('/admin/complaints', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allComplaints, allUsers, allProjects] = await Promise.all([
      db.select().from(complaints).orderBy(desc(complaints.createdAt)),
      db.select({ id: users.id, fullName: users.fullName, email: users.email }).from(users),
      db.select({ id: projects.id, title: projects.title, projectCode: projects.projectCode }).from(projects),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const projMap = new Map(allProjects.map((p) => [p.id, p]));
    return res.json({
      complaints: allComplaints.map((c) => ({
        ...c,
        reporterName: userMap.get(c.reporterId)?.fullName || 'User',
        targetName: c.targetUserId ? userMap.get(c.targetUserId)?.fullName || 'User' : 'Platform / General',
        projectTitle: c.projectId ? projMap.get(c.projectId)?.title || '' : '',
      })),
    });
  } catch (err) {
    console.error('Admin complaints error:', err);
    return res.status(500).json({ error: 'Failed to load complaints.' });
  }
});

router.patch('/admin/complaints/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status, resolutionNotes } = req.body;
    const allowed = ['Open', 'Under Review', 'Resolved', 'Rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid complaint status.' });
    }
    const rows = await db.select().from(complaints).where(eq(complaints.id, id)).limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Complaint not found.' });

    await db
      .update(complaints)
      .set({
        status,
        resolutionNotes: (resolutionNotes ?? rows[0].resolutionNotes).trim(),
        resolvedBy: ['Resolved', 'Rejected'].includes(status) ? req.currentUser!.id : rows[0].resolvedBy,
        updatedAt: new Date(),
      })
      .where(eq(complaints.id, id));

    await createNotification(
      rows[0].reporterId,
      'complaint_update',
      `Complaint Updated: ${status}`,
      `Your report "${rows[0].subject}" is now ${status}.`,
      '/complaints'
    );

    return res.json({ success: true });
  } catch (err) {
    console.error('Update complaint error:', err);
    return res.status(500).json({ error: 'Failed to update complaint.' });
  }
});

export default router;
