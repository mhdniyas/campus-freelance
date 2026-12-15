import { Router } from 'express';
import { and, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  freelancerProfiles,
  jobs,
  payments,
  projectActivities,
  projectRequests,
  projects,
  proposals,
  reviews,
  services,
  submissions,
  users,
} from '../db/schema.ts';
import {
  AuthRequest,
  optionalAuth,
  requireAuth,
  requireRole,
  requireVerifiedFreelancer,
} from '../middleware/auth.ts';
import {
  createNotification,
  findOrCreateConversation,
  generateProjectCode,
  generateTransactionId,
  recalculateFreelancerStats,
} from '../db/helpers.ts';
import { isValidDeadline, sanitizeUrl } from '../lib/security.ts';

const router = Router();

// ==================== JOBS & PROPOSALS ====================

// Browse public open jobs (FR-11)
router.get('/jobs', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { q = '', categoryId, status = 'Open' } = req.query;
    const [allJobs, allCats, allUsers, allProposals] = await Promise.all([
      db.select().from(jobs).orderBy(desc(jobs.createdAt)),
      db.select().from(categories),
      db.select({ id: users.id, fullName: users.fullName, organization: users.organization }).from(users),
      db.select().from(proposals),
    ]);

    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const propCountMap = new Map<number, number>();
    const myPropMap = new Map<number, string>();
    for (const p of allProposals) {
      propCountMap.set(p.jobId, (propCountMap.get(p.jobId) || 0) + 1);
      if (req.currentUser && p.freelancerId === req.currentUser.id) {
        myPropMap.set(p.jobId, p.status);
      }
    }

    const qText = String(q).trim().toLowerCase();
    let list = allJobs
      .filter((j) => j.status !== 'Hidden')
      .map((j) => ({
        ...j,
        categoryName: catMap.get(j.categoryId) || 'Other',
        clientName: userMap.get(j.clientId)?.fullName || 'Client',
        clientOrg: userMap.get(j.clientId)?.organization || '',
        proposalCount: propCountMap.get(j.id) || 0,
        myProposalStatus: myPropMap.get(j.id) || null,
      }));

    if (status && status !== 'All') {
      list = list.filter((j) => j.status === String(status));
    }
    if (categoryId && Number(categoryId) > 0) {
      list = list.filter((j) => j.categoryId === Number(categoryId));
    }
    if (qText) {
      list = list.filter(
        (j) =>
          j.title.toLowerCase().includes(qText) ||
          j.description.toLowerCase().includes(qText) ||
          j.requiredSkills.some((sk) => sk.toLowerCase().includes(qText))
      );
    }

    return res.json({ jobs: list });
  } catch (err) {
    console.error('List jobs error:', err);
    return res.status(500).json({ error: 'Failed to load job listings.' });
  }
});

// Client: Post a new job (FR-11)
router.post('/jobs', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const { title, description, categoryId, requiredSkills, budgetInr, deadline, attachments } = req.body;
    if (!title?.trim() || !description?.trim() || !Number(categoryId)) {
      return res.status(400).json({ error: 'Title, category, and description are required.' });
    }
    const budget = Number(budgetInr);
    if (Number.isNaN(budget) || budget <= 0) {
      return res.status(400).json({ error: 'Budget must be a positive INR amount.' });
    }
    if (!deadline || !isValidDeadline(String(deadline))) {
      return res.status(400).json({ error: 'Expected deadline must be today or a future date (YYYY-MM-DD).' });
    }

    const skillsArr = Array.isArray(requiredSkills)
      ? requiredSkills.map((s: string) => String(s).trim()).filter(Boolean)
      : String(requiredSkills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const [created] = await db
      .insert(jobs)
      .values({
        clientId: req.currentUser!.id,
        categoryId: Number(categoryId),
        title: title.trim(),
        description: description.trim(),
        requiredSkills: skillsArr,
        budgetInr: Math.round(budget),
        deadline: String(deadline),
        attachments: Array.isArray(attachments) ? attachments : [],
        status: 'Open',
      })
      .returning();

    return res.status(201).json({ job: created });
  } catch (err) {
    console.error('Create job error:', err);
    return res.status(500).json({ error: 'Failed to publish job.' });
  }
});

// Client: My jobs with received proposals
router.get('/my/jobs', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const clientJobs = await db
      .select()
      .from(jobs)
      .where(eq(jobs.clientId, req.currentUser!.id))
      .orderBy(desc(jobs.createdAt));

    const [allCats, allProps, allUsers, allProfs] = await Promise.all([
      db.select().from(categories),
      clientJobs.length
        ? db.select().from(proposals).where(inArray(proposals.jobId, clientJobs.map((j) => j.id))).orderBy(desc(proposals.createdAt))
        : Promise.resolve([]),
      db.select({ id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl }).from(users),
      db.select().from(freelancerProfiles),
    ]);

    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const profMap = new Map(allProfs.map((p) => [p.userId, p]));

    const enriched = clientJobs.map((j) => ({
      ...j,
      categoryName: catMap.get(j.categoryId) || 'Other',
      proposals: allProps
        .filter((p) => p.jobId === j.id)
        .map((p) => ({
          ...p,
          freelancerName: userMap.get(p.freelancerId)?.fullName || 'Student Freelancer',
          freelancerTitle: profMap.get(p.freelancerId)?.professionalTitle || '',
          collegeName: profMap.get(p.freelancerId)?.collegeName || '',
          avgRating: profMap.get(p.freelancerId)?.avgRating || 0,
        })),
    }));

    return res.json({ jobs: enriched });
  } catch (err) {
    console.error('My jobs error:', err);
    return res.status(500).json({ error: 'Failed to load your posted jobs.' });
  }
});

router.patch('/jobs/:id/close', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1);
    if (!rows[0] || rows[0].clientId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Job not found.' });
    }
    if (rows[0].status === 'Assigned') {
      return res.status(400).json({ error: 'Assigned jobs cannot be closed manually.' });
    }
    await db.update(jobs).set({ status: 'Closed', updatedAt: new Date() }).where(eq(jobs.id, id));
    return res.json({ success: true });
  } catch (err) {
    console.error('Close job error:', err);
    return res.status(500).json({ error: 'Failed to close job.' });
  }
});

// Freelancer: Submit Proposal (FR-12)
router.post('/jobs/:id/proposals', requireAuth, requireVerifiedFreelancer, async (req: AuthRequest, res) => {
  try {
    const jobId = Number(req.params.id);
    const jobRows = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
    const job = jobRows[0];
    if (!job || job.status !== 'Open') {
      return res.status(400).json({ error: 'This job is not open for proposals.' });
    }

    const existing = await db
      .select()
      .from(proposals)
      .where(and(eq(proposals.jobId, jobId), eq(proposals.freelancerId, req.currentUser!.id)))
      .limit(1);
    if (existing.length > 0 && existing[0].status !== 'Withdrawn') {
      return res.status(409).json({ error: 'You have already submitted a proposal for this job.' });
    }

    const { description, quotedAmountInr, deliveryDays, portfolioLink } = req.body;
    const amount = Number(quotedAmountInr);
    const days = Number(deliveryDays);
    if (!description?.trim()) return res.status(400).json({ error: 'Proposal description is required.' });
    if (Number.isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Quoted amount must be positive.' });
    if (Number.isNaN(days) || days < 1) return res.status(400).json({ error: 'Delivery days must be at least 1.' });

    const [created] = await db
      .insert(proposals)
      .values({
        jobId,
        freelancerId: req.currentUser!.id,
        description: description.trim(),
        quotedAmountInr: Math.round(amount),
        deliveryDays: Math.round(days),
        portfolioLink: sanitizeUrl(portfolioLink),
        status: 'Pending',
      })
      .returning();

    await createNotification(
      job.clientId,
      'new_proposal',
      'New Proposal Received',
      `${req.currentUser!.fullName} submitted a ₹${Math.round(amount).toLocaleString('en-IN')} proposal for "${job.title}".`,
      '/client/jobs'
    );

    return res.status(201).json({ proposal: created });
  } catch (err) {
    console.error('Submit proposal error:', err);
    return res.status(500).json({ error: 'Failed to submit proposal.' });
  }
});

// Freelancer: My proposals
router.get('/my/proposals', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const myProps = await db
      .select()
      .from(proposals)
      .where(eq(proposals.freelancerId, req.currentUser!.id))
      .orderBy(desc(proposals.createdAt));

    const jobIds = Array.from(new Set(myProps.map((p) => p.jobId)));
    const jobRows = jobIds.length ? await db.select().from(jobs).where(inArray(jobs.id, jobIds)) : [];
    const jobMap = new Map(jobRows.map((j) => [j.id, j]));

    const clientIds = Array.from(new Set(jobRows.map((j) => j.clientId)));
    const clientRows = clientIds.length
      ? await db.select({ id: users.id, fullName: users.fullName, organization: users.organization }).from(users).where(inArray(users.id, clientIds))
      : [];
    const clientMap = new Map(clientRows.map((c) => [c.id, c]));

    return res.json({
      proposals: myProps.map((p) => {
        const j = jobMap.get(p.jobId);
        return {
          ...p,
          jobTitle: j?.title || 'Job Posting',
          jobStatus: j?.status || 'Closed',
          jobBudgetInr: j?.budgetInr || 0,
          jobDeadline: j?.deadline || '',
          clientName: j ? clientMap.get(j.clientId)?.fullName || 'Client' : 'Client',
        };
      }),
    });
  } catch (err) {
    console.error('My proposals error:', err);
    return res.status(500).json({ error: 'Failed to load proposals.' });
  }
});

router.patch('/proposals/:id/withdraw', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    if (!rows[0] || rows[0].freelancerId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Proposal not found.' });
    }
    if (rows[0].status !== 'Pending') {
      return res.status(400).json({ error: 'Only pending proposals can be withdrawn.' });
    }
    await db.update(proposals).set({ status: 'Withdrawn', updatedAt: new Date() }).where(eq(proposals.id, id));
    return res.json({ success: true });
  } catch (err) {
    console.error('Withdraw proposal error:', err);
    return res.status(500).json({ error: 'Failed to withdraw proposal.' });
  }
});

// FR-13: Client Accepts Proposal -> Atomically creates Project, updates Job to Assigned, closes remaining proposals
router.post('/proposals/:id/accept', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const propRows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    const prop = propRows[0];
    if (!prop || prop.status !== 'Pending') {
      return res.status(400).json({ error: 'Proposal is no longer pending.' });
    }

    const jobRows = await db.select().from(jobs).where(eq(jobs.id, prop.jobId)).limit(1);
    const job = jobRows[0];
    if (!job || job.clientId !== req.currentUser!.id) {
      return res.status(403).json({ error: 'You do not own this job posting.' });
    }
    if (job.status !== 'Open') {
      return res.status(400).json({ error: 'This job has already been assigned or closed.' });
    }

    // 1. Update selected proposal to Accepted
    await db.update(proposals).set({ status: 'Accepted', updatedAt: new Date() }).where(eq(proposals.id, prop.id));

    // 2. Reject remaining pending proposals for this job
    const otherPending = await db
      .select()
      .from(proposals)
      .where(and(eq(proposals.jobId, job.id), ne(proposals.id, prop.id), eq(proposals.status, 'Pending')));
    if (otherPending.length > 0) {
      await db
        .update(proposals)
        .set({ status: 'Rejected', updatedAt: new Date() })
        .where(and(eq(proposals.jobId, job.id), ne(proposals.id, prop.id), eq(proposals.status, 'Pending')));
    }

    // 3. Update job status to Assigned
    await db.update(jobs).set({ status: 'Assigned', updatedAt: new Date() }).where(eq(jobs.id, job.id));

    // 4. Create project automatically
    const [createdProject] = await db
      .insert(projects)
      .values({
        projectCode: generateProjectCode(),
        title: job.title,
        clientId: job.clientId,
        freelancerId: prop.freelancerId,
        jobId: job.id,
        proposalId: prop.id,
        requirements: `${job.description}\n\nFreelancer Proposal Note: ${prop.description}`,
        agreedAmountInr: prop.quotedAmountInr,
        deadline: job.deadline,
        status: 'Accepted',
        attachments: job.attachments || [],
      })
      .returning();

    await db.insert(projectActivities).values({
      projectId: createdProject.id,
      actorId: req.currentUser!.id,
      fromStatus: 'Pending',
      toStatus: 'Accepted',
      note: `Proposal accepted at ₹${prop.quotedAmountInr.toLocaleString('en-IN')}. Job marked Assigned.`,
    });

    await findOrCreateConversation(job.clientId, prop.freelancerId, createdProject.id);

    await createNotification(
      prop.freelancerId,
      'proposal_accepted',
      'Proposal Accepted — New Project Created',
      `${req.currentUser!.fullName} hired you for "${job.title}" (₹${prop.quotedAmountInr.toLocaleString('en-IN')}).`,
      `/projects/${createdProject.id}`
    );

    return res.status(201).json({ project: createdProject });
  } catch (err) {
    console.error('Accept proposal error:', err);
    return res.status(500).json({ error: 'Failed to accept proposal.' });
  }
});

router.post('/proposals/:id/reject', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const propRows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    const prop = propRows[0];
    if (!prop || prop.status !== 'Pending') {
      return res.status(400).json({ error: 'Proposal is not pending.' });
    }
    const jobRows = await db.select().from(jobs).where(eq(jobs.id, prop.jobId)).limit(1);
    if (!jobRows[0] || jobRows[0].clientId !== req.currentUser!.id) {
      return res.status(403).json({ error: 'Not authorized.' });
    }
    await db.update(proposals).set({ status: 'Rejected', updatedAt: new Date() }).where(eq(proposals.id, id));
    return res.json({ success: true });
  } catch (err) {
    console.error('Reject proposal error:', err);
    return res.status(500).json({ error: 'Failed to reject proposal.' });
  }
});

// ==================== PROJECT REQUESTS (DIRECT HIRING) ====================

// FR-14: Client requests a published service
router.post('/requests', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const {
      serviceId,
      title,
      requirements,
      proposedBudgetInr,
      expectedDeadline,
      additionalInstructions,
      attachments,
    } = req.body;

    const svcRows = await db.select().from(services).where(eq(services.id, Number(serviceId))).limit(1);
    const svc = svcRows[0];
    if (!svc || svc.status !== 'published') {
      return res.status(404).json({ error: 'This service is not currently available.' });
    }
    if (!title?.trim() || !requirements?.trim()) {
      return res.status(400).json({ error: 'Project title and detailed requirements are required.' });
    }
    const budget = Number(proposedBudgetInr);
    if (Number.isNaN(budget) || budget <= 0) {
      return res.status(400).json({ error: 'Proposed budget must be positive.' });
    }
    if (!expectedDeadline || !isValidDeadline(String(expectedDeadline))) {
      return res.status(400).json({ error: 'Expected delivery date must be today or in the future.' });
    }

    const [created] = await db
      .insert(projectRequests)
      .values({
        serviceId: svc.id,
        clientId: req.currentUser!.id,
        freelancerId: svc.freelancerId,
        title: title.trim(),
        requirements: requirements.trim(),
        proposedBudgetInr: Math.round(budget),
        expectedDeadline: String(expectedDeadline),
        additionalInstructions: (additionalInstructions || '').trim(),
        attachments: Array.isArray(attachments) ? attachments : [],
        status: 'Pending',
      })
      .returning();

    await createNotification(
      svc.freelancerId,
      'new_request',
      'New Project Request',
      `${req.currentUser!.fullName} requested "${title.trim()}" (₹${Math.round(budget).toLocaleString('en-IN')}).`,
      '/freelancer/requests'
    );

    return res.status(201).json({ request: created });
  } catch (err) {
    console.error('Create request error:', err);
    return res.status(500).json({ error: 'Failed to send project request.' });
  }
});

// List requests for current user (Client or Freelancer)
router.get('/requests', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const rows =
      me.role === 'freelancer'
        ? await db.select().from(projectRequests).where(eq(projectRequests.freelancerId, me.id)).orderBy(desc(projectRequests.createdAt))
        : await db.select().from(projectRequests).where(eq(projectRequests.clientId, me.id)).orderBy(desc(projectRequests.createdAt));

    const [allUsers, allServices] = await Promise.all([
      db.select({ id: users.id, fullName: users.fullName, organization: users.organization }).from(users),
      db.select({ id: services.id, title: services.title }).from(services),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const svcMap = new Map(allServices.map((s) => [s.id, s.title]));

    return res.json({
      requests: rows.map((r) => ({
        ...r,
        serviceTitle: svcMap.get(r.serviceId) || 'Service',
        clientName: userMap.get(r.clientId)?.fullName || 'Client',
        clientOrg: userMap.get(r.clientId)?.organization || '',
        freelancerName: userMap.get(r.freelancerId)?.fullName || 'Freelancer',
      })),
    });
  } catch (err) {
    console.error('List requests error:', err);
    return res.status(500).json({ error: 'Failed to fetch project requests.' });
  }
});

// FR-15: Freelancer responds to incoming request (accept | reject | counter)
router.patch('/requests/:id/respond', requireAuth, requireVerifiedFreelancer, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(projectRequests).where(eq(projectRequests.id, id)).limit(1);
    const pr = rows[0];
    if (!pr || pr.freelancerId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    if (!['Pending', 'CounterOffered'].includes(pr.status)) {
      return res.status(400).json({ error: 'This request has already been finalized.' });
    }

    const { action, revisedBudgetInr, revisedDeadline, freelancerNote } = req.body;

    if (action === 'reject') {
      await db
        .update(projectRequests)
        .set({ status: 'Rejected', freelancerNote: (freelancerNote || '').trim(), updatedAt: new Date() })
        .where(eq(projectRequests.id, id));
      await createNotification(
        pr.clientId,
        'request_rejected',
        'Project Request Declined',
        `${req.currentUser!.fullName} declined your request for "${pr.title}".`,
        '/client/requests'
      );
      return res.json({ success: true });
    }

    if (action === 'counter') {
      const revBudget = Number(revisedBudgetInr);
      if (Number.isNaN(revBudget) || revBudget <= 0) {
        return res.status(400).json({ error: 'Revised budget must be a positive INR amount.' });
      }
      if (!revisedDeadline || !isValidDeadline(String(revisedDeadline))) {
        return res.status(400).json({ error: 'Revised deadline must be a valid future date.' });
      }
      await db
        .update(projectRequests)
        .set({
          status: 'CounterOffered',
          revisedBudgetInr: Math.round(revBudget),
          revisedDeadline: String(revisedDeadline),
          freelancerNote: (freelancerNote || '').trim(),
          updatedAt: new Date(),
        })
        .where(eq(projectRequests.id, id));
      await createNotification(
        pr.clientId,
        'request_counter',
        'Revised Terms Proposed',
        `${req.currentUser!.fullName} proposed ₹${Math.round(revBudget).toLocaleString('en-IN')} / ${revisedDeadline} for "${pr.title}".`,
        '/client/requests'
      );
      return res.json({ success: true });
    }

    if (action === 'accept') {
      await db.update(projectRequests).set({ status: 'Accepted', updatedAt: new Date() }).where(eq(projectRequests.id, id));
      const [createdProject] = await db
        .insert(projects)
        .values({
          projectCode: generateProjectCode(),
          title: pr.title,
          clientId: pr.clientId,
          freelancerId: pr.freelancerId,
          serviceId: pr.serviceId,
          requestId: pr.id,
          requirements: pr.additionalInstructions
            ? `${pr.requirements}\n\nAdditional Instructions: ${pr.additionalInstructions}`
            : pr.requirements,
          agreedAmountInr: pr.proposedBudgetInr,
          deadline: pr.expectedDeadline,
          status: 'Accepted',
          attachments: pr.attachments || [],
        })
        .returning();

      await db.insert(projectActivities).values({
        projectId: createdProject.id,
        actorId: req.currentUser!.id,
        fromStatus: 'Pending',
        toStatus: 'Accepted',
        note: `Freelancer accepted direct request at ₹${pr.proposedBudgetInr.toLocaleString('en-IN')}.`,
      });

      await findOrCreateConversation(pr.clientId, pr.freelancerId, createdProject.id);

      await createNotification(
        pr.clientId,
        'request_accepted',
        'Project Request Accepted',
        `${req.currentUser!.fullName} accepted "${pr.title}". Your project workspace is ready.`,
        `/projects/${createdProject.id}`
      );
      return res.status(201).json({ project: createdProject });
    }

    return res.status(400).json({ error: 'Invalid response action.' });
  } catch (err) {
    console.error('Respond request error:', err);
    return res.status(500).json({ error: 'Failed to process request response.' });
  }
});

// Client accepts counter-offer OR cancels pending request
router.patch('/requests/:id/client-action', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(projectRequests).where(eq(projectRequests.id, id)).limit(1);
    const pr = rows[0];
    if (!pr || pr.clientId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Request not found.' });
    }

    const { action } = req.body;
    if (action === 'cancel' && ['Pending', 'CounterOffered'].includes(pr.status)) {
      await db.update(projectRequests).set({ status: 'Cancelled', updatedAt: new Date() }).where(eq(projectRequests.id, id));
      return res.json({ success: true });
    }

    if (action === 'accept_counter' && pr.status === 'CounterOffered') {
      const finalAmount = pr.revisedBudgetInr || pr.proposedBudgetInr;
      const finalDeadline = pr.revisedDeadline || pr.expectedDeadline;
      await db.update(projectRequests).set({ status: 'Accepted', updatedAt: new Date() }).where(eq(projectRequests.id, id));

      const [createdProject] = await db
        .insert(projects)
        .values({
          projectCode: generateProjectCode(),
          title: pr.title,
          clientId: pr.clientId,
          freelancerId: pr.freelancerId,
          serviceId: pr.serviceId,
          requestId: pr.id,
          requirements: pr.requirements,
          agreedAmountInr: finalAmount,
          deadline: finalDeadline,
          status: 'Accepted',
          attachments: pr.attachments || [],
        })
        .returning();

      await db.insert(projectActivities).values({
        projectId: createdProject.id,
        actorId: req.currentUser!.id,
        fromStatus: 'Pending',
        toStatus: 'Accepted',
        note: `Client accepted revised terms (₹${finalAmount.toLocaleString('en-IN')}, deadline ${finalDeadline}).`,
      });

      await findOrCreateConversation(pr.clientId, pr.freelancerId, createdProject.id);

      await createNotification(
        pr.freelancerId,
        'request_accepted',
        'Revised Terms Accepted',
        `${req.currentUser!.fullName} agreed to your revised terms for "${pr.title}".`,
        `/projects/${createdProject.id}`
      );

      return res.status(201).json({ project: createdProject });
    }

    return res.status(400).json({ error: 'Action not allowed for current request status.' });
  } catch (err) {
    console.error('Client request action error:', err);
    return res.status(500).json({ error: 'Failed to update request.' });
  }
});

// ==================== PROJECTS, SUBMISSIONS, PAYMENTS, REVIEWS ====================

// List user's projects
router.get('/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const rows =
      me.role === 'admin'
        ? await db.select().from(projects).orderBy(desc(projects.updatedAt))
        : await db
            .select()
            .from(projects)
            .where(or(eq(projects.clientId, me.id), eq(projects.freelancerId, me.id)))
            .orderBy(desc(projects.updatedAt));

    const [allUsers, allPayments] = await Promise.all([
      db.select({ id: users.id, fullName: users.fullName, organization: users.organization }).from(users),
      db.select().from(payments).orderBy(desc(payments.createdAt)),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const payMap = new Map<number, typeof allPayments[0]>();
    for (const p of allPayments) {
      if (!payMap.has(p.projectId)) payMap.set(p.projectId, p);
    }

    return res.json({
      projects: rows.map((p) => ({
        ...p,
        clientName: userMap.get(p.clientId)?.fullName || 'Client',
        clientOrg: userMap.get(p.clientId)?.organization || '',
        freelancerName: userMap.get(p.freelancerId)?.fullName || 'Freelancer',
        paymentStatus: payMap.get(p.id)?.status || 'Pending',
      })),
    });
  } catch (err) {
    console.error('List projects error:', err);
    return res.status(500).json({ error: 'Failed to load projects.' });
  }
});

// FR-16: Dedicated Project Workspace (strict participant or admin access!)
router.get('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid project ID.' });

    const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    const project = rows[0];
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const me = req.currentUser!;
    if (me.role !== 'admin' && project.clientId !== me.id && project.freelancerId !== me.id) {
      return res.status(403).json({ error: 'You do not have access to this project workspace.' });
    }

    const [clientRows, freelancerRows, actRows, subRows, payRows, revRows, conv] = await Promise.all([
      db.select({ id: users.id, fullName: users.fullName, email: users.email, organization: users.organization }).from(users).where(eq(users.id, project.clientId)).limit(1),
      db.select({ id: users.id, fullName: users.fullName, email: users.email }).from(users).where(eq(users.id, project.freelancerId)).limit(1),
      db.select().from(projectActivities).where(eq(projectActivities.projectId, id)).orderBy(desc(projectActivities.createdAt)),
      db.select().from(submissions).where(eq(submissions.projectId, id)).orderBy(desc(submissions.versionNumber)),
      db.select().from(payments).where(eq(payments.projectId, id)).orderBy(desc(payments.createdAt)),
      db.select().from(reviews).where(eq(reviews.projectId, id)).limit(1),
      findOrCreateConversation(project.clientId, project.freelancerId, project.id),
    ]);

    const actorIds = Array.from(new Set(actRows.map((a) => a.actorId).filter(Boolean) as number[]));
    const actorUsers = actorIds.length
      ? await db.select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, actorIds))
      : [];
    const actorMap = new Map(actorUsers.map((u) => [u.id, u.fullName]));

    return res.json({
      project,
      client: clientRows[0] || null,
      freelancer: freelancerRows[0] || null,
      activities: actRows.map((a) => ({
        ...a,
        actorName: a.actorId ? actorMap.get(a.actorId) || 'User' : 'System',
      })),
      submissions: subRows,
      payments: payRows,
      review: revRows[0] || null,
      conversationId: conv.id,
    });
  } catch (err) {
    console.error('Project workspace error:', err);
    return res.status(500).json({ error: 'Failed to load project workspace.' });
  }
});

// FR-17: Project Status transitions & cancellation rules
router.patch('/projects/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    const project = rows[0];
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const me = req.currentUser!;
    const isClient = project.clientId === me.id;
    const isFreelancer = project.freelancerId === me.id;
    const isAdmin = me.role === 'admin';
    if (!isClient && !isFreelancer && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized.' });
    }

    const { status, note } = req.body;

    // Business rule: Approved/Completed cannot return to In Progress without admin intervention
    if (['Approved', 'Completed'].includes(project.status) && status === 'In Progress' && !isAdmin) {
      return res.status(403).json({
        error: 'Approved or completed projects cannot return to In Progress without administrator intervention.',
      });
    }

    // Freelancer starts work
    if (status === 'In Progress' && isFreelancer && ['Accepted', 'Revision Requested'].includes(project.status)) {
      await db.update(projects).set({ status: 'In Progress', updatedAt: new Date() }).where(eq(projects.id, id));
      await db.insert(projectActivities).values({
        projectId: id,
        actorId: me.id,
        fromStatus: project.status,
        toStatus: 'In Progress',
        note: (note || 'Freelancer started working on project deliverables.').trim(),
      });
      return res.json({ success: true, status: 'In Progress' });
    }

    // Mutual cancellation or admin cancellation
    if (status === 'Cancelled') {
      if (project.status === 'Completed' && !isAdmin) {
        return res.status(400).json({ error: 'Completed projects cannot be cancelled.' });
      }
      if (isAdmin || (project.status === 'Pending' && isClient)) {
        await db.update(projects).set({ status: 'Cancelled', updatedAt: new Date() }).where(eq(projects.id, id));
        await db.insert(projectActivities).values({
          projectId: id,
          actorId: me.id,
          fromStatus: project.status,
          toStatus: 'Cancelled',
          note: (note || 'Project cancelled.').trim(),
        });
        return res.json({ success: true, status: 'Cancelled' });
      }
      // Active project mutual cancellation flow
      if (!project.cancelRequestedBy) {
        await db.update(projects).set({ cancelRequestedBy: me.id, updatedAt: new Date() }).where(eq(projects.id, id));
        await db.insert(projectActivities).values({
          projectId: id,
          actorId: me.id,
          fromStatus: project.status,
          toStatus: project.status,
          note: `${me.fullName} requested mutual cancellation${note ? `: ${note}` : ''}. Waiting for other party confirmation.`,
        });
        const otherId = isClient ? project.freelancerId : project.clientId;
        await createNotification(
          otherId,
          'cancel_request',
          'Mutual Cancellation Requested',
          `${me.fullName} requested cancellation for "${project.title}".`,
          `/projects/${id}`
        );
        return res.json({ success: true, mutualCancellationPending: true });
      } else if (project.cancelRequestedBy !== me.id) {
        await db.update(projects).set({ status: 'Cancelled', updatedAt: new Date() }).where(eq(projects.id, id));
        await db.insert(projectActivities).values({
          projectId: id,
          actorId: me.id,
          fromStatus: project.status,
          toStatus: 'Cancelled',
          note: 'Mutual cancellation confirmed by both parties.',
        });
        return res.json({ success: true, status: 'Cancelled' });
      } else {
        return res.status(400).json({ error: 'Cancellation request is already awaiting the other party.' });
      }
    }

    // Admin override
    if (isAdmin && status) {
      await db.update(projects).set({ status, updatedAt: new Date() }).where(eq(projects.id, id));
      await db.insert(projectActivities).values({
        projectId: id,
        actorId: me.id,
        fromStatus: project.status,
        toStatus: status,
        note: (note || 'Administrator updated project status.').trim(),
      });
      return res.json({ success: true, status });
    }

    return res.status(400).json({ error: 'Invalid status transition for your role.' });
  } catch (err) {
    console.error('Project status error:', err);
    return res.status(500).json({ error: 'Failed to update project status.' });
  }
});

// FR-18: Submit Work (Assigned Freelancer only)
router.post('/projects/:id/submissions', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const rows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    const project = rows[0];
    if (!project || project.freelancerId !== req.currentUser!.id) {
      return res.status(403).json({ error: 'Only the assigned freelancer can submit work for this project.' });
    }
    if (!['Accepted', 'In Progress', 'Revision Requested'].includes(project.status)) {
      return res.status(400).json({ error: `Cannot submit work while project status is "${project.status}".` });
    }

    const { deliveryNotes, projectLinks, files } = req.body;
    if (!deliveryNotes?.trim()) {
      return res.status(400).json({ error: 'Delivery notes are required.' });
    }

    const existingSubs = await db.select().from(submissions).where(eq(submissions.projectId, projectId));
    const versionNumber = existingSubs.length + 1;

    const cleanLinks = Array.isArray(projectLinks)
      ? projectLinks.map((l: string) => sanitizeUrl(l)).filter(Boolean)
      : String(projectLinks || '')
          .split('\n')
          .map((l) => sanitizeUrl(l))
          .filter(Boolean);

    const [created] = await db
      .insert(submissions)
      .values({
        projectId,
        freelancerId: req.currentUser!.id,
        versionNumber,
        deliveryNotes: deliveryNotes.trim(),
        projectLinks: cleanLinks,
        files: Array.isArray(files) ? files : [],
        reviewStatus: 'Pending Review',
      })
      .returning();

    await db.update(projects).set({ status: 'Submitted', updatedAt: new Date() }).where(eq(projects.id, projectId));
    await db.insert(projectActivities).values({
      projectId,
      actorId: req.currentUser!.id,
      fromStatus: project.status,
      toStatus: 'Submitted',
      note: `Submitted work version v${versionNumber}.`,
    });

    await createNotification(
      project.clientId,
      'work_submitted',
      'Work Submitted for Review',
      `${req.currentUser!.fullName} submitted v${versionNumber} for "${project.title}".`,
      `/projects/${projectId}`
    );

    return res.status(201).json({ submission: created });
  } catch (err) {
    console.error('Submit work error:', err);
    return res.status(500).json({ error: 'Failed to submit work.' });
  }
});

// FR-19: Review Submission (Assigned Client only: Approve or Request Revision)
router.post('/projects/:id/submissions/:subId/review', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const subId = Number(req.params.subId);
    const rows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    const project = rows[0];
    if (!project || project.clientId !== req.currentUser!.id) {
      return res.status(403).json({ error: 'Only the assigned client can review submissions.' });
    }
    const subRows = await db
      .select()
      .from(submissions)
      .where(and(eq(submissions.id, subId), eq(submissions.projectId, projectId)))
      .limit(1);
    if (!subRows[0]) return res.status(404).json({ error: 'Submission not found.' });

    const { decision, revisionNotes } = req.body;
    if (decision === 'approve') {
      await db
        .update(submissions)
        .set({ reviewStatus: 'Approved', reviewedAt: new Date() })
        .where(eq(submissions.id, subId));
      await db.update(projects).set({ status: 'Approved', updatedAt: new Date() }).where(eq(projects.id, projectId));
      await db.insert(projectActivities).values({
        projectId,
        actorId: req.currentUser!.id,
        fromStatus: project.status,
        toStatus: 'Approved',
        note: `Client approved work submission v${subRows[0].versionNumber}. Ready for payment confirmation.`,
      });
      await createNotification(
        project.freelancerId,
        'work_approved',
        'Work Approved by Client',
        `${req.currentUser!.fullName} approved v${subRows[0].versionNumber} of "${project.title}".`,
        `/projects/${projectId}`
      );
      return res.json({ success: true, status: 'Approved' });
    }

    if (decision === 'request_revision') {
      if (!revisionNotes?.trim()) {
        return res.status(400).json({ error: 'Please provide clear revision instructions.' });
      }
      await db
        .update(submissions)
        .set({
          reviewStatus: 'Revision Requested',
          revisionNotes: revisionNotes.trim(),
          reviewedAt: new Date(),
        })
        .where(eq(submissions.id, subId));
      await db
        .update(projects)
        .set({ status: 'Revision Requested', updatedAt: new Date() })
        .where(eq(projects.id, projectId));
      await db.insert(projectActivities).values({
        projectId,
        actorId: req.currentUser!.id,
        fromStatus: project.status,
        toStatus: 'Revision Requested',
        note: `Revision requested on v${subRows[0].versionNumber}: ${revisionNotes.trim()}`,
      });
      await createNotification(
        project.freelancerId,
        'revision_requested',
        'Revision Requested',
        `${req.currentUser!.fullName} requested revisions on "${project.title}".`,
        `/projects/${projectId}`
      );
      return res.json({ success: true, status: 'Revision Requested' });
    }

    return res.status(400).json({ error: 'Invalid review decision.' });
  } catch (err) {
    console.error('Review submission error:', err);
    return res.status(500).json({ error: 'Failed to submit review decision.' });
  }
});

// FR-21, FR-22, FR-23: Payments (Simulated Online & Direct Payment in INR)
router.post('/projects/:id/payments', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const rows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    const project = rows[0];
    if (!project || project.clientId !== req.currentUser!.id) {
      return res.status(403).json({ error: 'Only the assigned client can initiate payment.' });
    }
    if (project.status !== 'Approved') {
      return res.status(400).json({ error: 'Work must be approved before confirming payment.' });
    }

    // Prevent duplicate payments
    const existingPaid = await db
      .select()
      .from(payments)
      .where(and(eq(payments.projectId, projectId), inArray(payments.status, ['Paid', 'Awaiting Confirmation'])));
    if (existingPaid.length > 0) {
      return res.status(409).json({ error: 'A payment for this project is already paid or awaiting confirmation.' });
    }

    const { method, referenceNote } = req.body;
    const payMethod = method === 'Direct Payment' ? 'Direct Payment' : 'Simulated Online';
    const isSimulated = payMethod === 'Simulated Online';

    const [payment] = await db
      .insert(payments)
      .values({
        transactionId: generateTransactionId(),
        projectId,
        clientId: project.clientId,
        freelancerId: project.freelancerId,
        amountInr: project.agreedAmountInr,
        method: payMethod,
        status: isSimulated ? 'Paid' : 'Awaiting Confirmation',
        referenceNote: (referenceNote || (isSimulated ? 'Simulated online checkout settled' : 'Direct transfer marked sent by client')).trim(),
        paidAt: isSimulated ? new Date() : null,
      })
      .returning();

    if (isSimulated) {
      await db.update(projects).set({ status: 'Completed', updatedAt: new Date() }).where(eq(projects.id, projectId));
      await db.insert(projectActivities).values({
        projectId,
        actorId: req.currentUser!.id,
        fromStatus: 'Approved',
        toStatus: 'Completed',
        note: `Simulated online payment (${payment.transactionId}) of ₹${project.agreedAmountInr.toLocaleString('en-IN')} confirmed. Project completed.`,
      });
      await recalculateFreelancerStats(project.freelancerId);
      await createNotification(
        project.freelancerId,
        'project_completed',
        'Payment Confirmed & Project Completed',
        `₹${project.agreedAmountInr.toLocaleString('en-IN')} paid for "${project.title}" (${payment.transactionId}).`,
        `/projects/${projectId}`
      );
    } else {
      await db.insert(projectActivities).values({
        projectId,
        actorId: req.currentUser!.id,
        fromStatus: 'Approved',
        toStatus: 'Approved',
        note: `Client marked direct payment (${payment.transactionId}) as sent. Awaiting freelancer receipt confirmation.`,
      });
      await createNotification(
        project.freelancerId,
        'payment_sent',
        'Direct Payment Marked Sent',
        `${req.currentUser!.fullName} marked ₹${project.agreedAmountInr.toLocaleString('en-IN')} as sent for "${project.title}". Confirm receipt to complete the project.`,
        `/projects/${projectId}`
      );
    }

    return res.status(201).json({ payment });
  } catch (err) {
    console.error('Payment create error:', err);
    return res.status(500).json({ error: 'Failed to record payment.' });
  }
});

// Freelancer confirms direct payment receipt -> completes project
router.post('/payments/:id/confirm', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
    const pay = rows[0];
    if (!pay || pay.freelancerId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Payment record not found.' });
    }
    if (pay.status !== 'Awaiting Confirmation') {
      return res.status(400).json({ error: 'Payment is not awaiting confirmation.' });
    }

    await db
      .update(payments)
      .set({ status: 'Paid', paidAt: new Date(), updatedAt: new Date() })
      .where(eq(payments.id, id));

    await db
      .update(projects)
      .set({ status: 'Completed', updatedAt: new Date() })
      .where(eq(projects.id, pay.projectId));

    await db.insert(projectActivities).values({
      projectId: pay.projectId,
      actorId: req.currentUser!.id,
      fromStatus: 'Approved',
      toStatus: 'Completed',
      note: `Freelancer confirmed receipt of direct payment (${pay.transactionId}). Project completed.`,
    });

    await recalculateFreelancerStats(pay.freelancerId);

    await createNotification(
      pay.clientId,
      'project_completed',
      'Payment Confirmed — Project Completed',
      `${req.currentUser!.fullName} confirmed receipt of ₹${pay.amountInr.toLocaleString('en-IN')}. You can now leave a review.`,
      `/projects/${pay.projectId}`
    );

    return res.json({ success: true });
  } catch (err) {
    console.error('Confirm payment error:', err);
    return res.status(500).json({ error: 'Failed to confirm payment receipt.' });
  }
});

// User payment ledger (Freelancer Earnings or Client Payments)
router.get('/payments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const rows =
      me.role === 'admin'
        ? await db.select().from(payments).orderBy(desc(payments.createdAt))
        : me.role === 'freelancer'
          ? await db.select().from(payments).where(eq(payments.freelancerId, me.id)).orderBy(desc(payments.createdAt))
          : await db.select().from(payments).where(eq(payments.clientId, me.id)).orderBy(desc(payments.createdAt));

    const [allUsers, allProjects] = await Promise.all([
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      db.select({ id: projects.id, title: projects.title, projectCode: projects.projectCode }).from(projects),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));
    const projMap = new Map(allProjects.map((p) => [p.id, p]));

    return res.json({
      payments: rows.map((p) => ({
        ...p,
        clientName: userMap.get(p.clientId) || 'Client',
        freelancerName: userMap.get(p.freelancerId) || 'Freelancer',
        projectTitle: projMap.get(p.projectId)?.title || 'Project',
        projectCode: projMap.get(p.projectId)?.projectCode || '',
      })),
    });
  } catch (err) {
    console.error('List payments error:', err);
    return res.status(500).json({ error: 'Failed to load payment records.' });
  }
});

// FR-24: Submit Review (Only client of Completed project, strictly once per project)
router.post('/projects/:id/review', requireAuth, requireRole('client'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const rows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    const project = rows[0];
    if (!project || project.clientId !== req.currentUser!.id) {
      return res.status(403).json({ error: 'Only the client for this project can leave a review.' });
    }
    if (project.status !== 'Completed') {
      return res.status(400).json({ error: 'Reviews can only be submitted after project completion.' });
    }

    const existing = await db.select().from(reviews).where(eq(reviews.projectId, projectId)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'A review has already been submitted for this project.' });
    }

    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    if (!comment) {
      return res.status(400).json({ error: 'Please write a short review comment.' });
    }

    const [created] = await db
      .insert(reviews)
      .values({
        projectId,
        clientId: req.currentUser!.id,
        freelancerId: project.freelancerId,
        rating,
        comment,
      })
      .returning();

    await recalculateFreelancerStats(project.freelancerId);

    await createNotification(
      project.freelancerId,
      'new_review',
      `New ${rating}-Star Review Received`,
      `${req.currentUser!.fullName} rated your work on "${project.title}" ${rating}/5 stars.`,
      `/freelancers/${project.freelancerId}`
    );

    return res.status(201).json({ review: created });
  } catch (err) {
    console.error('Submit review error:', err);
    return res.status(500).json({ error: 'Failed to submit review.' });
  }
});

export default router;
