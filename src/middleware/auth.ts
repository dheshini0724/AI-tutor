import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/repository.ts';

export type UserRole = 'faculty' | 'student';

export interface AuthRequest extends Request {
  user?: {
    uid: string;
    email: string;
    displayName: string;
    role: UserRole;
    linkedStudentId: string;
    token?: DecodedIdToken;
    isServiceToken?: boolean;
  };
}

function constantTimeMatch(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sendUnauthorized(res: Response, message: string, code = 'UNAUTHORIZED'): void {
  res.status(401).json({
    success: false,
    message,
    data: null,
    error: { code, detail: message },
    timestamp: new Date().toISOString(),
  });
}

function sendForbidden(res: Response, message: string): void {
  res.status(403).json({
    success: false,
    message,
    data: null,
    error: { code: 'FORBIDDEN', detail: message },
    timestamp: new Date().toISOString(),
  });
}

/** Verifies Firebase ID token from Authorization: Bearer <idToken> and syncs user row in PostgreSQL. */
export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendUnauthorized(res, 'Sign in required to access this resource.');
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    sendUnauthorized(res, 'Empty authorization token.');
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? '';
    const displayName =
      typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : email.split('@')[0] || 'Learner';
    const userRow = await getOrCreateUser({
      uid: decoded.uid,
      email,
      displayName,
    });
    req.user = {
      uid: userRow.uid,
      email: userRow.email,
      displayName: userRow.displayName || displayName,
      role: userRow.role === 'student' ? 'student' : 'faculty',
      linkedStudentId: userRow.linkedStudentId,
      token: decoded,
    };
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    sendUnauthorized(res, 'Invalid or expired sign-in token.');
  }
};

/**
 * Allows either a verified Firebase user OR a matching server-side
 * PIPELINE_API_TOKEN (for Team 1 / Team 2 server-to-server webhooks).
 */
export const requireAuthOrPipelineToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendUnauthorized(res, 'Missing bearer token or pipeline credential.');
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const pipelineSecret = (process.env['PIPELINE_API_TOKEN'] ?? '').trim();
  if (pipelineSecret && token && constantTimeMatch(pipelineSecret, token)) {
    req.user = {
      uid: 'service-pipeline',
      email: 'pipeline@internal',
      displayName: 'Peer Pipeline Service',
      role: 'faculty',
      linkedStudentId: '',
      isServiceToken: true,
    };
    next();
    return;
  }
  await requireAuth(req, res, next);
};

/** Ensures the authenticated user holds the faculty role. */
export const requireFaculty = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    sendUnauthorized(res, 'Sign in required.');
    return;
  }
  if (req.user.role !== 'faculty') {
    sendForbidden(res, 'Faculty access is required for this action.');
    return;
  }
  next();
};
