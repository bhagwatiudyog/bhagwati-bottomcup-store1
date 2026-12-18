import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { DecodedIdToken } from 'firebase-admin/auth';
import { getOrCreateUser } from '../db/users.ts';
import { db } from '../db/index.ts';
import { teamMembers, users } from '../db/schema.ts';
import { eq, and } from 'drizzle-orm';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    isSeeded: boolean;
    websiteUrl: string | null;
    createdAt: Date | null;
  };
  workspace?: {
    ownerId: number;
    ownerEmail: string;
    isCollaborative: boolean;
    websiteUrl: string | null;
    canEdit: boolean;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;

    // Sync to PostgreSQL DB using our upsert helper
    const email = decodedToken.email || 'no-email@auth.firebase';
    const dbUser = await getOrCreateUser(decodedToken.uid, email);
    req.dbUser = dbUser;

    const normalizedEmail = email.toLowerCase().trim();
    const companyTeamEmails = [
      'bhagwatiudyog1@gmail.com',
      'parthdrolia@gmail.com',
      'parthdrolia1@gmail.com',
      'rajeevdrolia1@gmail.com',
      'rajeevdrolia.1@gmail.com',
      'anujdrolia.ad@gmail.com',
      'kishordrolia@gmail.com',
      'singhjitesh2409@gmail.com'
    ];

    let ownerId = dbUser.id;
    let ownerEmail = dbUser.email;
    let websiteUrl = dbUser.websiteUrl;
    let isCollaborative = false;
    let canEdit = true;

    if (companyTeamEmails.includes(normalizedEmail) && normalizedEmail !== 'bhagwatiudyog1@gmail.com') {
      // Find or create bhagwatiudyog1@gmail.com owner record
      let ownerRecord = await db
        .select()
        .from(users)
        .where(eq(users.email, 'bhagwatiudyog1@gmail.com'))
        .limit(1);

      if (ownerRecord.length === 0) {
        ownerRecord = await db.insert(users)
          .values({
            uid: 'owner-bhagwatiudyog1-uid',
            email: 'bhagwatiudyog1@gmail.com',
            isSeeded: false,
          })
          .returning();
      }

      ownerId = ownerRecord[0].id;
      ownerEmail = 'bhagwatiudyog1@gmail.com';
      websiteUrl = ownerRecord[0].websiteUrl;
      isCollaborative = true;
      canEdit = true; // Executives and authorized staff have full edit access to operations

      // Auto-ensure they are in team_members table for the owner
      const existingMember = await db
        .select()
        .from(teamMembers)
        .where(and(eq(teamMembers.ownerId, ownerId), eq(teamMembers.memberEmail, normalizedEmail)))
        .limit(1);

      if (existingMember.length === 0) {
        await db.insert(teamMembers).values({
          ownerId,
          memberEmail: normalizedEmail,
        });
      }
    } else if (normalizedEmail === 'bhagwatiudyog1@gmail.com') {
      ownerId = dbUser.id;
      ownerEmail = dbUser.email;
      websiteUrl = dbUser.websiteUrl;
      isCollaborative = false;
      canEdit = true;
    } else {
      // Other generic users check if they are added as a team member of some workspace
      const shareRecord = await db
        .select({
          ownerId: teamMembers.ownerId,
          ownerEmail: users.email,
          websiteUrl: users.websiteUrl,
        })
        .from(teamMembers)
        .innerJoin(users, eq(teamMembers.ownerId, users.id))
        .where(eq(teamMembers.memberEmail, normalizedEmail))
        .limit(1);

      if (shareRecord && shareRecord.length > 0) {
        ownerId = shareRecord[0].ownerId;
        ownerEmail = shareRecord[0].ownerEmail;
        websiteUrl = shareRecord[0].websiteUrl;
        isCollaborative = true;
        canEdit = true;
      } else {
        ownerId = dbUser.id;
        ownerEmail = dbUser.email;
        websiteUrl = dbUser.websiteUrl;
        isCollaborative = false;
        canEdit = true;
      }
    }

    req.workspace = {
      ownerId,
      ownerEmail,
      isCollaborative,
      websiteUrl,
      canEdit,
    };

    next();
  } catch (error: any) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireEditAccess = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.workspace || !req.workspace.canEdit) {
    return res.status(403).json({ error: 'Access denied: You have view-only access to this workspace.' });
  }
  next();
};
