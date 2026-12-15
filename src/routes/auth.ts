import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  freelancerProfiles,
  freelancerSkills,
  messages,
  notifications,
  skills,
  studentVerifications,
  users,
} from '../db/schema.ts';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  hashPassword,
  resolveSafeUploadPath,
  sanitizeUrl,
  signSessionToken,
  verifyPassword,
} from '../lib/security.ts';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.ts';
import { createNotification, getLatestVerification } from '../db/helpers.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const router = Router();

const privateIdsDir = path.resolve(process.cwd(), 'uploads/private_ids');
const publicFilesDir = path.resolve(process.cwd(), 'uploads/files');
fs.mkdirSync(privateIdsDir, { recursive: true });
fs.mkdirSync(publicFilesDir, { recursive: true });

const makeUploader = (destDir: string) =>
  multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, destDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const safeBase = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        cb(null, `${Date.now()}_${safeBase}${ext}`);
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
        return cb(new Error('Unsupported file type. Allowed: PNG, JPG, WEBP, PDF, ZIP, DOC, PPT, TXT.'));
      }
      cb(null, true);
    },
  });

const idUpload = makeUploader(privateIdsDir);
const generalUpload = makeUploader(publicFilesDir);

// FR-01: Registration (Freelancer or Client)
router.post('/auth/register', idUpload.single('studentIdCard'), async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      password,
      confirmPassword,
      role,
      collegeName,
      department,
      academicYear,
      studentIdNumber,
      organization,
    } = req.body;

    if (!fullName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    const accountRole = role === 'freelancer' ? 'freelancer' : 'client';

    if (accountRole === 'freelancer') {
      if (!collegeName?.trim() || !department?.trim() || !academicYear?.trim() || !studentIdNumber?.trim()) {
        return res.status(400).json({
          error: 'Freelancers must provide college name, department, academic year, and student ID.',
        });
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }

    const [newUser] = await db
      .insert(users)
      .values({
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: (phone || '').trim(),
        passwordHash: hashPassword(password),
        role: accountRole,
        status: 'active',
        organization: (organization || '').trim(),
      })
      .returning();

    let verificationStatus = 'Not Submitted';

    if (accountRole === 'freelancer') {
      await db.insert(freelancerProfiles).values({
        userId: newUser.id,
        professionalTitle: `${department.trim()} Student`,
        collegeName: collegeName.trim(),
        department: department.trim(),
        academicYear: academicYear.trim(),
        studentIdNumber: studentIdNumber.trim(),
        experienceLevel: 'Beginner',
        availability: 'Available',
        startingPriceInr: 1000,
      });

      const uploadedFile = req.file;
      await db.insert(studentVerifications).values({
        userId: newUser.id,
        collegeName: collegeName.trim(),
        department: department.trim(),
        academicYear: academicYear.trim(),
        studentIdNumber: studentIdNumber.trim(),
        idCardPath: uploadedFile ? uploadedFile.filename : '',
        idCardOriginalName: uploadedFile ? uploadedFile.originalname : 'Submitted during registration',
        status: 'Pending',
      });
      verificationStatus = 'Pending';

      // Notify all admins of pending verification
      const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'));
      for (const a of admins) {
        await createNotification(
          a.id,
          'verification_pending',
          'New Student Verification Request',
          `${newUser.fullName} (${collegeName.trim()}) submitted student verification details.`,
          '/admin/verifications'
        );
      }
    }

    const token = signSessionToken({ userId: newUser.id, role: newUser.role, email: newUser.email });
    return res.status(201).json({
      token,
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        status: newUser.status,
        avatarUrl: newUser.avatarUrl,
        organization: newUser.organization,
        bio: newUser.bio,
        verificationStatus,
      },
    });
  } catch (err: any) {
    console.error('Register error:', err);
    return res.status(500).json({ error: err.message || 'Registration failed. Please try again.' });
  }
});

// FR-02: Login (with optional admin portal check)
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password, adminOnly } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const rows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
    const user = rows[0];
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({
        error: 'This account is currently suspended. Contact an administrator.',
      });
    }
    if (adminOnly && user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator credentials are required for the Admin Portal.' });
    }

    const ver = user.role === 'freelancer' ? await getLatestVerification(user.id) : null;
    const token = signSessionToken({ userId: user.id, role: user.role, email: user.email });

    return res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        avatarUrl: user.avatarUrl,
        organization: user.organization,
        bio: user.bio,
        verificationStatus: ver?.status || 'Not Submitted',
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

// Firebase Auth Google Sign-In synchronization
router.post('/auth/firebase-sync', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing Firebase ID token.' });
    }
    const idToken = authHeader.slice(7).trim();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    if (!email) {
      return res.status(400).json({ error: 'Google account must provide an email address.' });
    }

    const preferredRole = req.body.role === 'freelancer' ? 'freelancer' : 'client';
    let rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    let user = rows[0];

    if (!user) {
      const inserted = await db
        .insert(users)
        .values({
          uid: decoded.uid,
          email,
          fullName: decoded.name || email.split('@')[0],
          role: preferredRole,
          status: 'active',
          avatarUrl: decoded.picture || '',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email, updatedAt: new Date() },
        })
        .returning();
      user = inserted[0];

      if (user.role === 'freelancer') {
        await db
          .insert(freelancerProfiles)
          .values({
            userId: user.id,
            professionalTitle: 'Student Freelancer',
          })
          .onConflictDoNothing();
      }
    } else {
      if (user.status === 'suspended') {
        return res.status(403).json({ error: 'This account is suspended.' });
      }
      if (!user.uid) {
        await db.update(users).set({ uid: decoded.uid, updatedAt: new Date() }).where(eq(users.id, user.id));
      }
    }

    const ver = user.role === 'freelancer' ? await getLatestVerification(user.id) : null;
    const token = signSessionToken({ userId: user.id, role: user.role, email: user.email });
    return res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        avatarUrl: user.avatarUrl,
        organization: user.organization,
        bio: user.bio,
        verificationStatus: ver?.status || 'Not Submitted',
      },
    });
  } catch (err) {
    console.error('Firebase sync error:', err);
    return res.status(401).json({ error: 'Google authentication could not be verified.' });
  }
});

// Get current session profile + badges
router.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    let profile: any = null;
    let verification: any = null;
    let mySkillNames: string[] = [];

    if (me.role === 'freelancer') {
      const profRows = await db
        .select()
        .from(freelancerProfiles)
        .where(eq(freelancerProfiles.userId, me.id))
        .limit(1);
      profile = profRows[0] || null;
      if (profile) {
        const fsRows = await db
          .select({ name: skills.name })
          .from(freelancerSkills)
          .innerJoin(skills, eq(freelancerSkills.skillId, skills.id))
          .where(eq(freelancerSkills.freelancerProfileId, profile.id));
        mySkillNames = fsRows.map((r) => r.name);
      }
      verification = await getLatestVerification(me.id);
    }

    const unreadNotifs = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.userId, me.id), eq(notifications.isRead, false)));

    return res.json({
      user: me,
      freelancerProfile: profile ? { ...profile, skills: mySkillNames } : null,
      verification,
      unreadNotificationsCount: unreadNotifs.length,
    });
  } catch (err) {
    console.error('Auth me error:', err);
    return res.status(500).json({ error: 'Failed to load account profile.' });
  }
});

// Update profile (FR-04 Freelancer & Client profile management)
router.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.currentUser!;
    const {
      fullName,
      phone,
      avatarUrl,
      organization,
      bio,
      professionalTitle,
      collegeName,
      department,
      academicYear,
      experienceLevel,
      availability,
      startingPriceInr,
      portfolioLinks,
      skillNames,
    } = req.body;

    if (fullName !== undefined && !String(fullName).trim()) {
      return res.status(400).json({ error: 'Full name cannot be empty.' });
    }

    await db
      .update(users)
      .set({
        fullName: fullName !== undefined ? String(fullName).trim() : me.fullName,
        phone: phone !== undefined ? String(phone).trim() : me.phone,
        avatarUrl: avatarUrl !== undefined ? sanitizeUrl(avatarUrl) : me.avatarUrl,
        organization: organization !== undefined ? String(organization).trim() : me.organization,
        bio: bio !== undefined ? String(bio).trim() : me.bio,
        updatedAt: new Date(),
      })
      .where(eq(users.id, me.id));

    if (me.role === 'freelancer') {
      const priceVal = startingPriceInr !== undefined ? Number(startingPriceInr) : undefined;
      if (priceVal !== undefined && (Number.isNaN(priceVal) || priceVal < 0)) {
        return res.status(400).json({ error: 'Starting price must be a non-negative INR amount.' });
      }

      const cleanLinks: string[] | undefined = Array.isArray(portfolioLinks)
        ? portfolioLinks.map((u: string) => sanitizeUrl(u)).filter(Boolean)
        : undefined;

      let existingProf = await db
        .select()
        .from(freelancerProfiles)
        .where(eq(freelancerProfiles.userId, me.id))
        .limit(1);

      let profileId: number;
      if (!existingProf.length) {
        const [created] = await db
          .insert(freelancerProfiles)
          .values({
            userId: me.id,
            professionalTitle: professionalTitle?.trim() || 'Student Freelancer',
            bio: bio?.trim() || '',
            collegeName: collegeName?.trim() || '',
            department: department?.trim() || '',
            academicYear: academicYear?.trim() || '',
            experienceLevel: experienceLevel || 'Intermediate',
            availability: availability || 'Available',
            startingPriceInr: priceVal ?? 1000,
            portfolioLinks: cleanLinks || [],
          })
          .returning();
        profileId = created.id;
      } else {
        profileId = existingProf[0].id;
        await db
          .update(freelancerProfiles)
          .set({
            professionalTitle: professionalTitle !== undefined ? String(professionalTitle).trim() : existingProf[0].professionalTitle,
            bio: bio !== undefined ? String(bio).trim() : existingProf[0].bio,
            collegeName: collegeName !== undefined ? String(collegeName).trim() : existingProf[0].collegeName,
            department: department !== undefined ? String(department).trim() : existingProf[0].department,
            academicYear: academicYear !== undefined ? String(academicYear).trim() : existingProf[0].academicYear,
            experienceLevel: experienceLevel || existingProf[0].experienceLevel,
            availability: availability || existingProf[0].availability,
            startingPriceInr: priceVal ?? existingProf[0].startingPriceInr,
            portfolioLinks: cleanLinks ?? existingProf[0].portfolioLinks,
            updatedAt: new Date(),
          })
          .where(eq(freelancerProfiles.id, profileId));
      }

      if (Array.isArray(skillNames)) {
        await db.delete(freelancerSkills).where(eq(freelancerSkills.freelancerProfileId, profileId));
        const uniqueNames = Array.from(
          new Set(skillNames.map((s: string) => String(s).trim()).filter(Boolean))
        );
        for (const name of uniqueNames) {
          let sRow = await db.select().from(skills).where(eq(skills.name, name)).limit(1);
          if (!sRow.length) {
            sRow = await db.insert(skills).values({ name }).onConflictDoNothing().returning();
            if (!sRow.length) {
              sRow = await db.select().from(skills).where(eq(skills.name, name)).limit(1);
            }
          }
          if (sRow[0]) {
            await db
              .insert(freelancerSkills)
              .values({ freelancerProfileId: profileId, skillId: sRow[0].id })
              .onConflictDoNothing();
          }
        }
      }
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// FR-03: Submit / resubmit student verification with private ID upload
router.post(
  '/auth/verification',
  requireAuth,
  requireRole('freelancer'),
  idUpload.single('studentIdCard'),
  async (req: AuthRequest, res) => {
    try {
      const me = req.currentUser!;
      const { collegeName, department, academicYear, studentIdNumber } = req.body;
      if (!collegeName?.trim() || !department?.trim() || !academicYear?.trim() || !studentIdNumber?.trim()) {
        return res.status(400).json({ error: 'All college and student ID fields are required.' });
      }

      const existing = await getLatestVerification(me.id);
      if (existing?.status === 'Verified') {
        return res.status(400).json({ error: 'Your student account is already verified.' });
      }

      const file = req.file;
      const [record] = await db
        .insert(studentVerifications)
        .values({
          userId: me.id,
          collegeName: collegeName.trim(),
          department: department.trim(),
          academicYear: academicYear.trim(),
          studentIdNumber: studentIdNumber.trim(),
          idCardPath: file ? file.filename : existing?.idCardPath || '',
          idCardOriginalName: file ? file.originalname : existing?.idCardOriginalName || '',
          status: 'Pending',
          rejectionReason: '',
        })
        .returning();

      await db
        .update(freelancerProfiles)
        .set({
          collegeName: collegeName.trim(),
          department: department.trim(),
          academicYear: academicYear.trim(),
          studentIdNumber: studentIdNumber.trim(),
          updatedAt: new Date(),
        })
        .where(eq(freelancerProfiles.userId, me.id));

      const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'));
      for (const a of admins) {
        await createNotification(
          a.id,
          'verification_pending',
          'Student Verification Submitted',
          `${me.fullName} submitted student ID (${studentIdNumber.trim()}) for verification.`,
          '/admin/verifications'
        );
      }

      return res.status(201).json({ verification: record });
    } catch (err) {
      console.error('Verification submit error:', err);
      return res.status(500).json({ error: 'Failed to submit student verification.' });
    }
  }
);

// Protected Student ID Card viewer (Strictly Admin or owning student only!)
router.get('/verifications/:id/id-card', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid verification ID.' });
    const rows = await db
      .select()
      .from(studentVerifications)
      .where(eq(studentVerifications.id, id))
      .limit(1);
    const ver = rows[0];
    if (!ver) return res.status(404).json({ error: 'Verification record not found.' });

    const me = req.currentUser!;
    if (me.role !== 'admin' && ver.userId !== me.id) {
      return res.status(403).json({ error: 'Student ID documents are private.' });
    }
    if (!ver.idCardPath) {
      return res.status(404).json({ error: 'No ID card file attached.' });
    }

    const safePath = resolveSafeUploadPath(privateIdsDir, ver.idCardPath);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: 'ID card file not found on disk.' });
    }
    return res.sendFile(safePath);
  } catch (err) {
    console.error('ID card serve error:', err);
    return res.status(500).json({ error: 'Failed to retrieve verification document.' });
  }
});

// General authenticated file upload (service cover, portfolio, submission files, chat attachments)
router.post('/uploads', requireAuth, generalUpload.single('file'), (req: AuthRequest, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a file to upload.' });
  }
  return res.status(201).json({
    name: req.file.originalname,
    url: `/api/uploads/${encodeURIComponent(req.file.filename)}`,
  });
});

// Serve uploaded workspace/portfolio files safely with path confinement
router.get('/uploads/:filename', (req, res) => {
  const safePath = resolveSafeUploadPath(publicFilesDir, req.params.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }
  return res.sendFile(safePath);
});

export default router;
