import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import { getLatestVerification } from '../db/helpers.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string | null;
  fullName: string;
  email: string;
  phone: string;
  role: 'freelancer' | 'client' | 'admin';
  status: string;
  avatarUrl: string;
  organization: string;
  bio: string;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected' | 'Not Submitted';
}

export interface AuthRequest extends Request {
  currentUser?: AuthenticatedUser;
}

async function resolveUserFromToken(token: string): Promise<AuthenticatedUser | null> {
  // 1. Try server-signed Campus Freelance session token
  const session = verifySessionToken(token);
  if (session) {
    const rows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    const user = rows[0];
    if (!user) return null;
    const ver = user.role === 'freelancer' ? await getLatestVerification(user.id) : null;
    return {
      id: user.id,
      uid: user.uid,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role as AuthenticatedUser['role'],
      status: user.status,
      avatarUrl: user.avatarUrl,
      organization: user.organization,
      bio: user.bio,
      verificationStatus: (ver?.status as AuthenticatedUser['verificationStatus']) || 'Not Submitted',
    };
  }

  // 2. Otherwise verify Firebase Auth ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!email) return null;

    let rows = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    if (!rows.length) {
      rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (rows.length) {
        await db.update(users).set({ uid: decoded.uid, updatedAt: new Date() }).where(eq(users.id, rows[0].id));
      } else {
        // Auto-provision Google Sign-In user via upsert
        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email,
            fullName: decoded.name || email.split('@')[0],
            role: 'client',
            status: 'active',
            avatarUrl: decoded.picture || '',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email, updatedAt: new Date() },
          })
          .returning();
        rows = inserted;
      }
    }

    const user = rows[0];
    const ver = user.role === 'freelancer' ? await getLatestVerification(user.id) : null;
    return {
      id: user.id,
      uid: user.uid,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role as AuthenticatedUser['role'],
      status: user.status,
      avatarUrl: user.avatarUrl,
      organization: user.organization,
      bio: user.bio,
      verificationStatus: (ver?.status as AuthenticatedUser['verificationStatus']) || 'Not Submitted',
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = authHeader.slice(7).trim();
  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({
        error: 'Your account has been suspended by an administrator. Contact support for assistance.',
      });
    }
    req.currentUser = user;
    return next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(401).json({ error: 'Unable to verify credentials.' });
  }
};

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const user = await resolveUserFromToken(token);
      if (user && user.status !== 'suspended') {
        req.currentUser = user;
      }
    } catch {
      // ignore invalid optional token
    }
  }
  return next();
};

export const requireRole = (...roles: Array<'freelancer' | 'client' | 'admin'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.currentUser.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    return next();
  };
};

export const requireVerifiedFreelancer = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.currentUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.currentUser.role !== 'freelancer') {
    return res.status(403).json({ error: 'Only student freelancers can perform this action.' });
  }
  if (req.currentUser.verificationStatus !== 'Verified') {
    return res.status(403).json({
      error: 'Student verification is required before publishing services, submitting proposals, or accepting projects.',
    });
  }
  return next();
};
