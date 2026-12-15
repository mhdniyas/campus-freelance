import { eq, desc, and, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  conversations,
  freelancerProfiles,
  notifications,
  projects,
  reviews,
  studentVerifications,
} from './schema.ts';

export async function createNotification(
  userId: number,
  type: string,
  title: string,
  message: string,
  linkPath = '/'
) {
  try {
    await db.insert(notifications).values({
      userId,
      type,
      title,
      message,
      linkPath,
    });
  } catch (err) {
    console.error('Failed to insert notification:', err);
  }
}

export async function getLatestVerification(userId: number) {
  try {
    const rows = await db
      .select()
      .from(studentVerifications)
      .where(eq(studentVerifications.userId, userId))
      .orderBy(desc(studentVerifications.createdAt))
      .limit(1);
    return rows[0] || null;
  } catch (err) {
    console.error('Failed to fetch verification:', err);
    throw new Error('Failed to load verification status.', { cause: err });
  }
}

export async function recalculateFreelancerStats(freelancerId: number) {
  try {
    const visibleReviews = await db
      .select({ rating: reviews.rating })
      .from(reviews)
      .where(and(eq(reviews.freelancerId, freelancerId), eq(reviews.isHidden, false)));

    const completedRows = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.freelancerId, freelancerId), eq(projects.status, 'Completed')));

    const reviewCount = visibleReviews.length;
    const avgRating =
      reviewCount > 0
        ? Number((visibleReviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount).toFixed(2))
        : 0;

    await db
      .update(freelancerProfiles)
      .set({
        avgRating,
        reviewCount,
        completedProjectsCount: completedRows.length,
        updatedAt: new Date(),
      })
      .where(eq(freelancerProfiles.userId, freelancerId));
  } catch (err) {
    console.error('Failed to recalculate freelancer stats:', err);
  }
}

export async function findOrCreateConversation(
  userAId: number,
  userBId: number,
  projectId?: number | null
) {
  const [one, two] = userAId < userBId ? [userAId, userBId] : [userBId, userAId];
  const existing = await db
    .select()
    .from(conversations)
    .where(
      or(
        and(eq(conversations.participantOneId, one), eq(conversations.participantTwoId, two)),
        and(eq(conversations.participantOneId, two), eq(conversations.participantTwoId, one))
      )
    )
    .limit(1);

  if (existing.length > 0) {
    if (projectId && !existing[0].projectId) {
      await db
        .update(conversations)
        .set({ projectId })
        .where(eq(conversations.id, existing[0].id));
    }
    return existing[0];
  }

  const inserted = await db
    .insert(conversations)
    .values({
      participantOneId: one,
      participantTwoId: two,
      projectId: projectId ?? null,
      lastMessageAt: new Date(),
    })
    .returning();

  return inserted[0];
}

export function generateProjectCode(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CF-${year}-${rand}`;
}

export function generateTransactionId(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TXN-INR-${stamp}${rand}`;
}
