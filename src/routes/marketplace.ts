import { Router } from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  freelancerProfiles,
  freelancerSkills,
  jobs,
  portfolios,
  projects,
  reviews,
  services,
  skills,
  studentVerifications,
  users,
} from '../db/schema.ts';
import { AuthRequest, requireAuth, requireRole, requireVerifiedFreelancer } from '../middleware/auth.ts';
import { sanitizeUrl } from '../lib/security.ts';

const router = Router();

// Helper to map latest verification status per userId
async function getVerificationMap(): Promise<Map<number, string>> {
  const rows = await db
    .select()
    .from(studentVerifications)
    .orderBy(desc(studentVerifications.createdAt));
  const map = new Map<number, string>();
  for (const r of rows) {
    if (!map.has(r.userId)) {
      map.set(r.userId, r.status);
    }
  }
  return map;
}

// Helper to fetch skill names by profileId
async function getProfileSkillsMap(): Promise<Map<number, string[]>> {
  const rows = await db
    .select({
      profileId: freelancerSkills.freelancerProfileId,
      skillName: skills.name,
    })
    .from(freelancerSkills)
    .innerJoin(skills, eq(freelancerSkills.skillId, skills.id));
  const map = new Map<number, string[]>();
  for (const r of rows) {
    const list = map.get(r.profileId) || [];
    list.push(r.skillName);
    map.set(r.profileId, list);
  }
  return map;
}

// Public Landing Page aggregated real DB payload
router.get('/public/landing', async (_req, res) => {
  try {
    const [allCategories, allServices, allProfiles, allUsers, allJobs, completedProjects, visibleReviews] =
      await Promise.all([
        db.select().from(categories).where(eq(categories.isActive, true)).orderBy(categories.name),
        db.select().from(services).where(eq(services.status, 'published')).orderBy(desc(services.createdAt)),
        db.select().from(freelancerProfiles),
        db.select({
          id: users.id,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
          role: users.role,
          status: users.status,
          organization: users.organization,
        }).from(users),
        db.select({ id: jobs.id, status: jobs.status }).from(jobs),
        db.select({ id: projects.id }).from(projects).where(eq(projects.status, 'Completed')),
        db.select().from(reviews).where(eq(reviews.isHidden, false)).orderBy(desc(reviews.createdAt)).limit(4),
      ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const profileMap = new Map(allProfiles.map((p) => [p.userId, p]));
    const catMap = new Map(allCategories.map((c) => [c.id, c]));
    const verMap = await getVerificationMap();
    const skillsMap = await getProfileSkillsMap();

    const activeVerifiedServices = allServices
      .filter((s) => {
        const u = userMap.get(s.freelancerId);
        return u && u.status === 'active' && verMap.get(s.freelancerId) === 'Verified';
      })
      .map((s) => {
        const u = userMap.get(s.freelancerId)!;
        const p = profileMap.get(s.freelancerId);
        const c = catMap.get(s.categoryId);
        return {
          ...s,
          categoryName: c?.name || 'Other',
          freelancerName: u.fullName,
          freelancerAvatar: u.avatarUrl,
          collegeName: p?.collegeName || '',
          avgRating: p?.avgRating || 0,
          reviewCount: p?.reviewCount || 0,
          verified: true,
        };
      });

    const catCountMap = new Map<number, number>();
    for (const s of activeVerifiedServices) {
      catCountMap.set(s.categoryId, (catCountMap.get(s.categoryId) || 0) + 1);
    }

    const featuredFreelancers = allProfiles
      .filter((p) => {
        const u = userMap.get(p.userId);
        return u && u.status === 'active' && verMap.get(p.userId) === 'Verified';
      })
      .sort((a, b) => b.avgRating - a.avgRating || b.completedProjectsCount - a.completedProjectsCount)
      .slice(0, 6)
      .map((p) => {
        const u = userMap.get(p.userId)!;
        return {
          userId: p.userId,
          fullName: u.fullName,
          avatarUrl: u.avatarUrl,
          professionalTitle: p.professionalTitle,
          collegeName: p.collegeName,
          department: p.department,
          academicYear: p.academicYear,
          experienceLevel: p.experienceLevel,
          availability: p.availability,
          startingPriceInr: p.startingPriceInr,
          avgRating: p.avgRating,
          reviewCount: p.reviewCount,
          completedProjectsCount: p.completedProjectsCount,
          skills: skillsMap.get(p.id) || [],
          verified: true,
        };
      });

    const testimonials = visibleReviews.map((r) => {
      const client = userMap.get(r.clientId);
      const freelancer = userMap.get(r.freelancerId);
      return {
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        clientName: client?.fullName || 'Client',
        clientOrg: client?.organization || 'Independent Client',
        freelancerName: freelancer?.fullName || 'Student Freelancer',
        createdAt: r.createdAt,
      };
    });

    return res.json({
      stats: {
        verifiedStudents: featuredFreelancers.length,
        publishedServices: activeVerifiedServices.length,
        openJobs: allJobs.filter((j) => j.status === 'Open').length,
        completedProjects: completedProjects.length,
      },
      categories: allCategories.map((c) => ({
        ...c,
        serviceCount: catCountMap.get(c.id) || 0,
      })),
      featuredFreelancers,
      popularServices: activeVerifiedServices.slice(0, 8),
      testimonials,
    });
  } catch (err) {
    console.error('Landing error:', err);
    return res.status(500).json({ error: 'Failed to load marketplace overview.' });
  }
});

router.get('/categories', async (_req, res) => {
  try {
    const rows = await db.select().from(categories).where(eq(categories.isActive, true)).orderBy(categories.name);
    return res.json({ categories: rows });
  } catch (err) {
    console.error('Categories error:', err);
    return res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

router.get('/skills', async (_req, res) => {
  try {
    const rows = await db.select().from(skills).orderBy(skills.name);
    return res.json({ skills: rows });
  } catch (err) {
    console.error('Skills error:', err);
    return res.status(500).json({ error: 'Failed to fetch skills.' });
  }
});

// FR-08 & FR-09: Browse, Search, Filter & Sort Marketplace Services
router.get('/services', async (req, res) => {
  try {
    const {
      q = '',
      categoryId,
      minPrice,
      maxPrice,
      minRating,
      maxDeliveryDays,
      sort = 'recent',
    } = req.query;

    const [allServices, allCategories, allProfiles, allUsers] = await Promise.all([
      db.select().from(services).where(eq(services.status, 'published')).orderBy(desc(services.createdAt)),
      db.select().from(categories),
      db.select().from(freelancerProfiles),
      db.select({
        id: users.id,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        status: users.status,
      }).from(users),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const profileMap = new Map(allProfiles.map((p) => [p.userId, p]));
    const catMap = new Map(allCategories.map((c) => [c.id, c]));
    const verMap = await getVerificationMap();
    const skillsMap = await getProfileSkillsMap();

    const queryText = String(q).trim().toLowerCase();

    let enriched = allServices
      .filter((s) => {
        const u = userMap.get(s.freelancerId);
        return u && u.status === 'active' && verMap.get(s.freelancerId) === 'Verified';
      })
      .map((s) => {
        const u = userMap.get(s.freelancerId)!;
        const p = profileMap.get(s.freelancerId);
        const c = catMap.get(s.categoryId);
        const fSkills = p ? skillsMap.get(p.id) || [] : [];
        return {
          ...s,
          categoryName: c?.name || 'Other',
          freelancerName: u.fullName,
          freelancerAvatar: u.avatarUrl,
          collegeName: p?.collegeName || '',
          professionalTitle: p?.professionalTitle || '',
          avgRating: p?.avgRating || 0,
          reviewCount: p?.reviewCount || 0,
          skills: fSkills,
          verified: true,
        };
      });

    if (queryText) {
      enriched = enriched.filter(
        (s) =>
          s.title.toLowerCase().includes(queryText) ||
          s.description.toLowerCase().includes(queryText) ||
          s.freelancerName.toLowerCase().includes(queryText) ||
          s.categoryName.toLowerCase().includes(queryText) ||
          s.skills.some((sk) => sk.toLowerCase().includes(queryText))
      );
    }

    if (categoryId && Number(categoryId) > 0) {
      enriched = enriched.filter((s) => s.categoryId === Number(categoryId));
    }
    if (minPrice !== undefined && minPrice !== '') {
      enriched = enriched.filter((s) => s.priceInr >= Number(minPrice));
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      enriched = enriched.filter((s) => s.priceInr <= Number(maxPrice));
    }
    if (minRating !== undefined && minRating !== '') {
      enriched = enriched.filter((s) => s.avgRating >= Number(minRating));
    }
    if (maxDeliveryDays !== undefined && maxDeliveryDays !== '') {
      enriched = enriched.filter((s) => s.deliveryDays <= Number(maxDeliveryDays));
    }

    switch (String(sort)) {
      case 'price_asc':
        enriched.sort((a, b) => a.priceInr - b.priceInr);
        break;
      case 'price_desc':
        enriched.sort((a, b) => b.priceInr - a.priceInr);
        break;
      case 'rating':
        enriched.sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount);
        break;
      default:
        enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return res.json({ services: enriched });
  } catch (err) {
    console.error('Browse services error:', err);
    return res.status(500).json({ error: 'Failed to load marketplace services.' });
  }
});

// FR-10: Service Details
router.get('/services/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid service ID.' });

    const rows = await db.select().from(services).where(eq(services.id, id)).limit(1);
    const service = rows[0];
    if (!service) return res.status(404).json({ error: 'Service not found.' });

    const [catRow, userRow, profileRow, portfolioRows, reviewRows] = await Promise.all([
      db.select().from(categories).where(eq(categories.id, service.categoryId)).limit(1),
      db.select({
        id: users.id,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        bio: users.bio,
      }).from(users).where(eq(users.id, service.freelancerId)).limit(1),
      db.select().from(freelancerProfiles).where(eq(freelancerProfiles.userId, service.freelancerId)).limit(1),
      db.select().from(portfolios).where(eq(portfolios.freelancerId, service.freelancerId)).orderBy(desc(portfolios.createdAt)),
      db.select().from(reviews).where(and(eq(reviews.freelancerId, service.freelancerId), eq(reviews.isHidden, false))).orderBy(desc(reviews.createdAt)),
    ]);

    const verMap = await getVerificationMap();
    const skillsMap = await getProfileSkillsMap();
    const clientIds = Array.from(new Set(reviewRows.map((r) => r.clientId)));
    const clientUsers = clientIds.length
      ? await db.select({ id: users.id, fullName: users.fullName, organization: users.organization }).from(users).where(inArray(users.id, clientIds))
      : [];
    const clientMap = new Map(clientUsers.map((c) => [c.id, c]));

    const profile = profileRow[0];
    return res.json({
      service: {
        ...service,
        categoryName: catRow[0]?.name || 'Other',
      },
      freelancer: {
        userId: service.freelancerId,
        fullName: userRow[0]?.fullName || 'Student Freelancer',
        avatarUrl: userRow[0]?.avatarUrl || '',
        professionalTitle: profile?.professionalTitle || 'Student Freelancer',
        bio: profile?.bio || userRow[0]?.bio || '',
        collegeName: profile?.collegeName || '',
        department: profile?.department || '',
        academicYear: profile?.academicYear || '',
        experienceLevel: profile?.experienceLevel || 'Intermediate',
        availability: profile?.availability || 'Available',
        avgRating: profile?.avgRating || 0,
        reviewCount: profile?.reviewCount || 0,
        completedProjectsCount: profile?.completedProjectsCount || 0,
        verified: verMap.get(service.freelancerId) === 'Verified',
        skills: profile ? skillsMap.get(profile.id) || [] : [],
      },
      portfolios: portfolioRows,
      reviews: reviewRows.map((r) => ({
        ...r,
        clientName: clientMap.get(r.clientId)?.fullName || 'Client',
        clientOrg: clientMap.get(r.clientId)?.organization || '',
      })),
    });
  } catch (err) {
    console.error('Service detail error:', err);
    return res.status(500).json({ error: 'Failed to load service details.' });
  }
});

// Browse Freelancers (Public)
router.get('/freelancers', async (req, res) => {
  try {
    const { q = '', availability = '', verifiedOnly = 'false' } = req.query;
    const [allProfiles, allUsers] = await Promise.all([
      db.select().from(freelancerProfiles),
      db.select({
        id: users.id,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        status: users.status,
      }).from(users),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const verMap = await getVerificationMap();
    const skillsMap = await getProfileSkillsMap();
    const queryText = String(q).trim().toLowerCase();

    let list = allProfiles
      .filter((p) => {
        const u = userMap.get(p.userId);
        return u && u.status === 'active';
      })
      .map((p) => {
        const u = userMap.get(p.userId)!;
        const verified = verMap.get(p.userId) === 'Verified';
        return {
          userId: p.userId,
          fullName: u.fullName,
          avatarUrl: u.avatarUrl,
          professionalTitle: p.professionalTitle,
          bio: p.bio,
          collegeName: p.collegeName,
          department: p.department,
          academicYear: p.academicYear,
          experienceLevel: p.experienceLevel,
          availability: p.availability,
          startingPriceInr: p.startingPriceInr,
          avgRating: p.avgRating,
          reviewCount: p.reviewCount,
          completedProjectsCount: p.completedProjectsCount,
          skills: skillsMap.get(p.id) || [],
          verified,
        };
      });

    if (verifiedOnly === 'true') {
      list = list.filter((f) => f.verified);
    }
    if (availability) {
      list = list.filter((f) => f.availability === String(availability));
    }
    if (queryText) {
      list = list.filter(
        (f) =>
          f.fullName.toLowerCase().includes(queryText) ||
          f.professionalTitle.toLowerCase().includes(queryText) ||
          f.collegeName.toLowerCase().includes(queryText) ||
          f.skills.some((sk) => sk.toLowerCase().includes(queryText))
      );
    }

    list.sort((a, b) => Number(b.verified) - Number(a.verified) || b.avgRating - a.avgRating);
    return res.json({ freelancers: list });
  } catch (err) {
    console.error('Browse freelancers error:', err);
    return res.status(500).json({ error: 'Failed to load freelancers.' });
  }
});

// FR-05: Public Freelancer Profile (NEVER exposes private verification documents)
router.get('/freelancers/:userId', async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Invalid freelancer ID.' });

    const [userRows, profileRows, serviceRows, portfolioRows, reviewRows, allCats] = await Promise.all([
      db.select({
        id: users.id,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        status: users.status,
        createdAt: users.createdAt,
      }).from(users).where(and(eq(users.id, userId), eq(users.role, 'freelancer'))).limit(1),
      db.select().from(freelancerProfiles).where(eq(freelancerProfiles.userId, userId)).limit(1),
      db.select().from(services).where(and(eq(services.freelancerId, userId), eq(services.status, 'published'))).orderBy(desc(services.createdAt)),
      db.select().from(portfolios).where(eq(portfolios.freelancerId, userId)).orderBy(desc(portfolios.createdAt)),
      db.select().from(reviews).where(and(eq(reviews.freelancerId, userId), eq(reviews.isHidden, false))).orderBy(desc(reviews.createdAt)),
      db.select().from(categories),
    ]);

    if (!userRows[0] || !profileRows[0]) {
      return res.status(404).json({ error: 'Freelancer profile not found.' });
    }

    const verMap = await getVerificationMap();
    const skillsMap = await getProfileSkillsMap();
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));

    const clientIds = Array.from(new Set(reviewRows.map((r) => r.clientId)));
    const clientUsers = clientIds.length
      ? await db.select({ id: users.id, fullName: users.fullName, organization: users.organization }).from(users).where(inArray(users.id, clientIds))
      : [];
    const clientMap = new Map(clientUsers.map((c) => [c.id, c]));

    const p = profileRows[0];
    return res.json({
      freelancer: {
        userId: userRows[0].id,
        fullName: userRows[0].fullName,
        avatarUrl: userRows[0].avatarUrl,
        joinedAt: userRows[0].createdAt,
        professionalTitle: p.professionalTitle,
        bio: p.bio,
        collegeName: p.collegeName,
        department: p.department,
        academicYear: p.academicYear,
        experienceLevel: p.experienceLevel,
        availability: p.availability,
        startingPriceInr: p.startingPriceInr,
        portfolioLinks: p.portfolioLinks,
        avgRating: p.avgRating,
        reviewCount: p.reviewCount,
        completedProjectsCount: p.completedProjectsCount,
        skills: skillsMap.get(p.id) || [],
        verified: verMap.get(userId) === 'Verified',
      },
      services: serviceRows.map((s) => ({
        ...s,
        categoryName: catMap.get(s.categoryId) || 'Other',
      })),
      portfolios: portfolioRows,
      reviews: reviewRows.map((r) => ({
        ...r,
        clientName: clientMap.get(r.clientId)?.fullName || 'Client',
        clientOrg: clientMap.get(r.clientId)?.organization || '',
      })),
    });
  } catch (err) {
    console.error('Public freelancer profile error:', err);
    return res.status(500).json({ error: 'Failed to load freelancer profile.' });
  }
});

// FR-06 & FR-07: Freelancer's own services management
router.get('/my/services', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const [rows, allCats] = await Promise.all([
      db.select().from(services).where(eq(services.freelancerId, req.currentUser!.id)).orderBy(desc(services.updatedAt)),
      db.select().from(categories),
    ]);
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    return res.json({
      services: rows.map((s) => ({ ...s, categoryName: catMap.get(s.categoryId) || 'Other' })),
    });
  } catch (err) {
    console.error('My services error:', err);
    return res.status(500).json({ error: 'Failed to load your services.' });
  }
});

router.post('/services', requireAuth, requireVerifiedFreelancer, async (req: AuthRequest, res) => {
  try {
    const {
      title,
      categoryId,
      description,
      coverImage,
      priceInr,
      deliveryDays,
      revisionsIncluded,
      deliverables,
      clientRequirements,
      status = 'published',
    } = req.body;

    if (!title?.trim() || !description?.trim() || !Number(categoryId)) {
      return res.status(400).json({ error: 'Title, category, and description are required.' });
    }
    const price = Number(priceInr);
    const days = Number(deliveryDays);
    const revs = Number(revisionsIncluded ?? 2);
    if (Number.isNaN(price) || price <= 0) {
      return res.status(400).json({ error: 'Price must be a positive INR amount.' });
    }
    if (Number.isNaN(days) || days < 1 || days > 90) {
      return res.status(400).json({ error: 'Delivery duration must be between 1 and 90 days.' });
    }

    const cleanDeliverables = Array.isArray(deliverables)
      ? deliverables.map((d: string) => String(d).trim()).filter(Boolean)
      : String(deliverables || '')
          .split('\n')
          .map((d) => d.trim())
          .filter(Boolean);

    const allowedStatus = status === 'unpublished' ? 'unpublished' : 'published';

    const [created] = await db
      .insert(services)
      .values({
        freelancerId: req.currentUser!.id,
        categoryId: Number(categoryId),
        title: title.trim(),
        description: description.trim(),
        coverImage: sanitizeUrl(coverImage) || '/src/assets/images/service_web_dev_1796034803514.jpg',
        priceInr: Math.round(price),
        deliveryDays: Math.round(days),
        revisionsIncluded: Math.max(0, Math.round(revs)),
        deliverables: cleanDeliverables,
        clientRequirements: (clientRequirements || '').trim(),
        status: allowedStatus,
      })
      .returning();

    return res.status(201).json({ service: created });
  } catch (err) {
    console.error('Create service error:', err);
    return res.status(500).json({ error: 'Failed to create service.' });
  }
});

router.patch('/services/:id', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(services).where(eq(services.id, id)).limit(1);
    const svc = rows[0];
    if (!svc || svc.freelancerId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    if (svc.status === 'hidden_by_admin') {
      return res.status(403).json({ error: 'This service was hidden by an administrator and cannot be republished.' });
    }

    const {
      title,
      categoryId,
      description,
      coverImage,
      priceInr,
      deliveryDays,
      revisionsIncluded,
      deliverables,
      clientRequirements,
      status,
    } = req.body;

    if (status === 'published' && req.currentUser!.verificationStatus !== 'Verified') {
      return res.status(403).json({ error: 'Only verified students can publish services.' });
    }

    const price = priceInr !== undefined ? Number(priceInr) : svc.priceInr;
    if (Number.isNaN(price) || price <= 0) {
      return res.status(400).json({ error: 'Price must be positive.' });
    }

    const validStatuses = ['published', 'unpublished', 'archived'];
    const nextStatus = status && validStatuses.includes(status) ? status : svc.status;

    const cleanDeliverables =
      deliverables !== undefined
        ? Array.isArray(deliverables)
          ? deliverables.map((d: string) => String(d).trim()).filter(Boolean)
          : String(deliverables)
              .split('\n')
              .map((d) => d.trim())
              .filter(Boolean)
        : svc.deliverables;

    const [updated] = await db
      .update(services)
      .set({
        title: title !== undefined ? String(title).trim() : svc.title,
        categoryId: categoryId !== undefined ? Number(categoryId) : svc.categoryId,
        description: description !== undefined ? String(description).trim() : svc.description,
        coverImage: coverImage !== undefined ? sanitizeUrl(coverImage) || svc.coverImage : svc.coverImage,
        priceInr: Math.round(price),
        deliveryDays: deliveryDays !== undefined ? Math.max(1, Math.round(Number(deliveryDays))) : svc.deliveryDays,
        revisionsIncluded:
          revisionsIncluded !== undefined ? Math.max(0, Math.round(Number(revisionsIncluded))) : svc.revisionsIncluded,
        deliverables: cleanDeliverables,
        clientRequirements:
          clientRequirements !== undefined ? String(clientRequirements).trim() : svc.clientRequirements,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(services.id, id))
      .returning();

    return res.json({ service: updated });
  } catch (err) {
    console.error('Update service error:', err);
    return res.status(500).json({ error: 'Failed to update service.' });
  }
});

// Portfolio Management
router.get('/my/portfolios', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(portfolios)
      .where(eq(portfolios.freelancerId, req.currentUser!.id))
      .orderBy(desc(portfolios.createdAt));
    return res.json({ portfolios: rows });
  } catch (err) {
    console.error('My portfolios error:', err);
    return res.status(500).json({ error: 'Failed to fetch portfolio items.' });
  }
});

router.post('/portfolios', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const { title, description, category, imageUrl, projectUrl } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: 'Portfolio project title is required.' });
    }
    const [created] = await db
      .insert(portfolios)
      .values({
        freelancerId: req.currentUser!.id,
        title: title.trim(),
        description: (description || '').trim(),
        category: (category || 'General').trim(),
        imageUrl: sanitizeUrl(imageUrl),
        projectUrl: sanitizeUrl(projectUrl),
      })
      .returning();
    return res.status(201).json({ portfolio: created });
  } catch (err) {
    console.error('Create portfolio error:', err);
    return res.status(500).json({ error: 'Failed to add portfolio item.' });
  }
});

router.delete('/portfolios/:id', requireAuth, requireRole('freelancer'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db.select().from(portfolios).where(eq(portfolios.id, id)).limit(1);
    if (!rows[0] || rows[0].freelancerId !== req.currentUser!.id) {
      return res.status(404).json({ error: 'Portfolio item not found.' });
    }
    await db.delete(portfolios).where(eq(portfolios.id, id));
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete portfolio error:', err);
    return res.status(500).json({ error: 'Failed to delete portfolio item.' });
  }
});

export default router;
