import { db } from './index.ts';
import { users, teamMembers } from './schema.ts';
import { eq, and } from 'drizzle-orm';

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db.insert(users)
      .values({
        uid,
        email,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
        },
      })
      .returning();

    const user = result[0];

    // Auto-seed team members for bhagwatiudyog1@gmail.com
    if (email.toLowerCase().trim() === 'bhagwatiudyog1@gmail.com') {
      const viewOnlyEmails = [
        'parthdrolia@gmail.com',
        'rajeevdrolia1@gmail.com',
        'anujdrolia.ad@gmail.com',
        'kishordrolia@gmail.com'
      ];

      for (const tEmail of viewOnlyEmails) {
        const existing = await db
          .select()
          .from(teamMembers)
          .where(and(eq(teamMembers.ownerId, user.id), eq(teamMembers.memberEmail, tEmail)));

        if (existing.length === 0) {
          await db.insert(teamMembers).values({
            ownerId: user.id,
            memberEmail: tEmail,
          });
        }
      }
    }

    return user;
  } catch (error) {
    console.error("Failed to get or create user:", error);
    throw new Error("Failed to sync user session.", { cause: error });
  }
}
