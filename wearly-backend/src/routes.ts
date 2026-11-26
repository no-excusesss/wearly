import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Router } from 'express';

import { config } from './config.js';
import { query, transaction } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import type { ApiUser, OutfitRow, UserRow, WardrobeItemRow } from './types.js';
import {
  authRateLimit,
  requireAccount,
  requireOwnership,
  sessionToken,
  startSession,
  tokenHash,
} from './session.js';
import { validState } from './state-validation.js';

export const router = Router();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const genders = ['woman', 'man', 'nonbinary'] as const;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

type GoogleTokenInfo = {
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  error?: string;
};

async function verifyGoogleIdToken(idToken: string) {
  if (!config.googleWebClientId) {
    throw new ApiError(
      500,
      'Google sign-in is missing GOOGLE_WEB_CLIENT_ID on the backend.',
    );
  }

  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
  );
  const tokenInfo = (await response.json()) as GoogleTokenInfo;

  if (!response.ok || tokenInfo.error) {
    throw new ApiError(401, 'Google could not verify this sign-in.');
  }

  if (tokenInfo.aud !== config.googleWebClientId) {
    throw new ApiError(
      401,
      'Google sign-in client ID does not match this backend.',
    );
  }

  if (!tokenInfo.sub || !tokenInfo.email) {
    throw new ApiError(
      401,
      'Google did not return the account details WEARLY needs.',
    );
  }

  if (
    tokenInfo.email_verified !== true &&
    tokenInfo.email_verified !== 'true'
  ) {
    throw new ApiError(401, 'Google email is not verified.');
  }

  return {
    googleSub: tokenInfo.sub,
    email: normalizeEmail(tokenInfo.email),
    name: tokenInfo.name?.trim() || tokenInfo.email.split('@')[0],
    avatarUrl: tokenInfo.picture ?? null,
  };
}

function toApiUser(row: UserRow): ApiUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    gender: row.gender,
    avatarUrl: row.avatar_url ?? undefined,
    provider: row.provider,
    stylePreferences: Array.isArray(row.style_preferences)
      ? row.style_preferences
      : [],
    moodPreferences: Array.isArray(row.mood_preferences)
      ? row.mood_preferences
      : [],
    onboardingComplete: row.onboarding_complete,
    createdAt: row.created_at,
  };
}

function toApiWardrobeItem(row: WardrobeItemRow) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    imageUri: row.image_uri,
    category: row.category,
    color: row.color,
    style: row.style ?? undefined,
    season: row.season ?? undefined,
    createdAt: row.created_at,
  };
}

function outfitSignature(items: Array<{ id: string; category: string }>) {
  const order = ['dress', 'top', 'bottom', 'shoes', 'jacket', 'accessory'];
  return [...items]
    .sort(
      (a, b) =>
        order.indexOf(a.category) - order.indexOf(b.category) ||
        a.id.localeCompare(b.id),
    )
    .map((item) => `${item.category}:${item.id}`)
    .join('|');
}

function toApiOutfit(row: OutfitRow) {
  return {
    id: row.id,
    userId: row.user_id,
    occasion: row.occasion,
    moods: row.moods ?? [],
    items: row.items ?? [],
    signature: row.signature ?? outfitSignature(row.items ?? []),
    explanation: row.explanation ?? '',
    status: row.status ?? 'recommended',
    saved: row.saved,
    createdAt: row.created_at,
  };
}

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'wearly-backend' });
});

router.post(
  '/auth/demo',
  asyncHandler(async (_req, res) => {
    if (config.production) throw new ApiError(404, 'Demo access is disabled.');
    const result = await query<UserRow>(
      `INSERT INTO users (name, email, gender, provider, style_preferences, mood_preferences, onboarding_complete)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (email)
     DO UPDATE SET onboarding_complete = true
     RETURNING *`,
      [
        'WEARLY Guest',
        'guest@wearly.local',
        'nonbinary',
        'email',
        ['Minimal', 'Smart', 'Elegant'],
        ['confident', 'comfortable'],
        true,
      ],
    );

    await startSession(_req, res, result.rows[0].id);
    res.status(201).json({ user: toApiUser(result.rows[0]) });
  }),
);

router.use('/auth', authRateLimit);

router.post(
  '/auth/signup',
  asyncHandler(async (req, res) => {
    const {
      name,
      email,
      password,
      gender = 'nonbinary',
    } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      gender?: (typeof genders)[number];
    };
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 100) : '';
    const cleanEmail = normalizeEmail(typeof email === 'string' ? email : '');

    if (!cleanName) {
      throw new ApiError(400, 'Add your name so your stylist can address you.');
    }

    if (!emailRegex.test(cleanEmail)) {
      throw new ApiError(400, 'Enter a valid email address.');
    }

    if (
      typeof password !== 'string' ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    ) {
      throw new ApiError(400, 'Use at least 8 characters for your password.');
    }

    if (!genders.includes(gender)) {
      throw new ApiError(400, 'Choose a valid gender profile.');
    }

    const existing = await query<UserRow>(
      'SELECT * FROM users WHERE email = $1',
      [cleanEmail],
    );
    if (existing.rows[0]) {
      throw new ApiError(409, 'An account already exists for this email.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await query<UserRow>(
      `INSERT INTO users (name, email, gender, provider, password_hash, onboarding_complete)
     VALUES ($1, $2, $3, 'email', $4, true)
     ON CONFLICT (email)
     DO NOTHING
     RETURNING *`,
      [cleanName, cleanEmail, gender, passwordHash],
    );

    if (!result.rows[0])
      throw new ApiError(409, 'An account already exists for this email.');
    await startSession(req, res, result.rows[0].id);
    res.status(201).json({ user: toApiUser(result.rows[0]) });
  }),
);

router.post(
  '/auth/signin',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };
    const cleanEmail = normalizeEmail(typeof email === 'string' ? email : '');

    if (!emailRegex.test(cleanEmail)) {
      throw new ApiError(400, 'Enter a valid email address.');
    }

    if (
      typeof password !== 'string' ||
      !password ||
      Buffer.byteLength(password) > 72
    ) {
      throw new ApiError(400, 'Enter your password.');
    }

    const result = await query<UserRow>(
      'SELECT * FROM users WHERE email = $1',
      [cleanEmail],
    );
    const user = result.rows[0];

    if (!user?.password_hash) {
      throw new ApiError(401, 'Email or password is incorrect.');
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      throw new ApiError(401, 'Email or password is incorrect.');
    }

    await startSession(req, res, user.id);
    res.json({ user: toApiUser(user) });
  }),
);

router.post(
  '/auth/google',
  asyncHandler(async (req, res) => {
    const { idToken } = req.body as { idToken?: string };

    if (!idToken) {
      throw new ApiError(400, 'Google ID token is required.');
    }

    const googleUser = await verifyGoogleIdToken(idToken);
    const result = await query<UserRow>(
      `INSERT INTO users (name, email, avatar_url, provider, google_sub, onboarding_complete)
     VALUES ($1, $2, $3, 'google', $4, false)
     ON CONFLICT (email)
     DO UPDATE SET
       name = EXCLUDED.name,
       avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url),
       provider = 'google',
       google_sub = EXCLUDED.google_sub
     RETURNING *`,
      [
        googleUser.name,
        googleUser.email,
        googleUser.avatarUrl,
        googleUser.googleSub,
      ],
    );

    await startSession(req, res, result.rows[0].id);
    res.status(201).json({ user: toApiUser(result.rows[0]) });
  }),
);

router.post(
  '/auth/forgot-password',
  asyncHandler(async (req, res) => {
    const email = normalizeEmail(
      typeof req.body.email === 'string' ? req.body.email : '',
    );
    if (!emailRegex.test(email))
      throw new ApiError(400, 'Enter a valid email address.');
    if (config.production && !config.mailDeliveryUrl)
      throw new ApiError(
        503,
        'Password recovery email delivery has not been configured.',
      );
    const user = (
      await query<UserRow>('SELECT * FROM users WHERE email=$1', [email])
    ).rows[0];
    let resetUrl: string | undefined;
    if (user) {
      const token = randomBytes(32).toString('hex');
      await query('DELETE FROM password_resets WHERE user_id=$1', [user.id]);
      await query(
        "INSERT INTO password_resets(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 minutes')",
        [tokenHash(token), user.id],
      );
      resetUrl = `${config.webOrigin}/reset-password?token=${token}`;
      if (config.mailDeliveryUrl) {
        const delivery = await fetch(config.mailDeliveryUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.mailDeliverySecret}`,
          },
          body: JSON.stringify({
            to: email,
            subject: 'Reset your Wearly password',
            text: `Use this link within 30 minutes: ${resetUrl}`,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!delivery.ok)
          throw new ApiError(503, 'Email delivery is temporarily unavailable.');
      }
    }
    res.json({
      message:
        'If this email has an account, a recovery link has been requested.',
      ...(!config.production && resetUrl
        ? { developmentResetUrl: resetUrl }
        : {}),
    });
  }),
);

router.post(
  '/auth/reset-password',
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as {
      token?: string;
      password?: string;
    };
    if (
      typeof token !== 'string' ||
      !/^[a-f0-9]{64}$/.test(token) ||
      typeof password !== 'string' ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      throw new ApiError(
        400,
        'Use a valid reset link and an 8–72 byte password.',
      );
    const passwordHash = await bcrypt.hash(password, 12);
    // Consume the token, change the password and revoke sessions as one transaction.
    await transaction(async (client) => {
      const reset = (
        await client.query<{ user_id: string }>(
          'DELETE FROM password_resets WHERE token_hash=$1 AND expires_at>now() RETURNING user_id',
          [tokenHash(token)],
        )
      ).rows[0];
      if (!reset)
        throw new ApiError(
          400,
          'That reset link has expired or has already been used.',
        );
      await client.query('UPDATE users SET password_hash=$1 WHERE id=$2', [
        passwordHash,
        reset.user_id,
      ]);
      await client.query('DELETE FROM sessions WHERE user_id=$1', [
        reset.user_id,
      ]);
    });
    res.clearCookie('wearly_session', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: config.production,
    });
    res.json({
      message: 'Your password was updated. Sign in with your new password.',
    });
  }),
);

// All routes below require a real, server-validated session.
router.use(requireAccount);
router.get('/auth/me', (req, res) =>
  res.json({ user: toApiUser(req.account!) }),
);
router.post(
  '/auth/logout',
  asyncHandler(async (req, res) => {
    await query('DELETE FROM sessions WHERE token_hash=$1', [
      tokenHash(sessionToken(req)),
    ]);
    res.clearCookie('wearly_session', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: config.production,
    });
    res.json({ ok: true });
  }),
);
router.post(
  '/auth/change-password',
  asyncHandler(async (req, res) => {
    const { currentPassword, password } = req.body as {
      currentPassword?: string;
      password?: string;
    };
    if (
      typeof password !== 'string' ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      throw new ApiError(
        400,
        'Use at least 8 characters and at most 72 bytes.',
      );
    if (
      typeof currentPassword !== 'string' ||
      !req.account?.password_hash ||
      !(await bcrypt.compare(currentPassword, req.account.password_hash))
    )
      throw new ApiError(400, 'Your current password is incorrect.');
    await query('UPDATE users SET password_hash=$1 WHERE id=$2', [
      await bcrypt.hash(password, 12),
      req.account.id,
    ]);
    await query('DELETE FROM sessions WHERE user_id=$1', [req.account.id]);
    await startSession(req, res, req.account.id);
    res.json({ message: 'Password changed. Other sessions were signed out.' });
  }),
);

router.get(
  '/me/state',
  asyncHandler(async (req, res) => {
    const row = (
      await query<{ state: unknown; revision: number }>(
        'SELECT state,revision FROM app_states WHERE user_id=$1',
        [req.account!.id],
      )
    ).rows[0];
    res.json(row ?? { state: null, revision: 0 });
  }),
);
router.put(
  '/me/state',
  asyncHandler(async (req, res) => {
    const { state, expectedRevision, expectedAccountId } = req.body as {
      state?: Record<string, unknown>;
      expectedRevision?: number;
      expectedAccountId?: string;
    };
    if (
      expectedAccountId !== undefined &&
      expectedAccountId !== req.account!.id
    )
      throw new ApiError(
        409,
        'Your backend session changed. Sign in again before syncing.',
      );
    if (
      !validState(state) ||
      !Number.isInteger(expectedRevision) ||
      expectedRevision! < 0
    )
      throw new ApiError(
        400,
        'A valid wardrobe state and revision are required.',
      );
    if (
      (state.wardrobe as unknown[]).length > 5000 ||
      (state.outfits as unknown[]).length > 10000 ||
      Buffer.byteLength(JSON.stringify(state)) > 8_000_000
    )
      throw new ApiError(
        413,
        'This library is too large. Export a backup and reduce image sizes.',
      );
    await query(
      'INSERT INTO app_states(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',
      [req.account!.id],
    );
    const result = await query<{ revision: number }>(
      'UPDATE app_states SET state=$1,revision=revision+1,updated_at=now() WHERE user_id=$2 AND revision=$3 RETURNING revision',
      [JSON.stringify(state), req.account!.id, expectedRevision],
    );
    if (!result.rows[0])
      throw new ApiError(
        409,
        'This wardrobe changed on another device. Export your local copy before reloading cloud data.',
      );
    res.json(result.rows[0]);
  }),
);
router.use('/users/:userId', requireOwnership);
router.use(
  ['/wardrobe/:itemId', '/outfits/:outfitId'],
  asyncHandler(async (req, _res, next) => {
    const itemId = req.params.itemId;
    const id = itemId ?? req.params.outfitId;
    if (!id || !/^[0-9a-f-]{36}$/i.test(String(id)))
      throw new ApiError(404, 'Record not found.');
    const table = itemId ? 'wardrobe_items' : 'outfits';
    const owned = await query(
      `SELECT id FROM ${table} WHERE id=$1 AND user_id=$2`,
      [id, req.account!.id],
    );
    if (!owned.rows[0]) throw new ApiError(404, 'Record not found.');
    next();
  }),
);

router.get(
  '/users/:userId',
  asyncHandler(async (req, res) => {
    const result = await query<UserRow>('SELECT * FROM users WHERE id = $1', [
      req.params.userId,
    ]);
    if (!result.rows[0]) {
      throw new ApiError(404, 'User not found.');
    }
    res.json({ user: toApiUser(result.rows[0]) });
  }),
);

router.patch(
  '/users/:userId',
  asyncHandler(async (req, res) => {
    const currentResult = await query<UserRow>(
      'SELECT * FROM users WHERE id = $1',
      [req.params.userId],
    );
    const current = currentResult.rows[0];

    if (!current) {
      throw new ApiError(404, 'User not found.');
    }

    const updates = req.body as Partial<{
      name: string;
      avatarUrl: string | null;
      stylePreferences: string[];
      moodPreferences: string[];
      onboardingComplete: boolean;
      gender: (typeof genders)[number];
    }>;

    if (
      updates.name !== undefined &&
      (typeof updates.name !== 'string' ||
        !updates.name.trim() ||
        updates.name.length > 100)
    )
      throw new ApiError(400, 'Use a name of 1–100 characters.');
    if (
      updates.avatarUrl !== undefined &&
      updates.avatarUrl !== null &&
      (typeof updates.avatarUrl !== 'string' ||
        updates.avatarUrl.length > 1_000_000 ||
        !/^(https?:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(
          updates.avatarUrl,
        ))
    )
      throw new ApiError(400, 'Use a valid profile image.');
    for (const values of [updates.stylePreferences, updates.moodPreferences])
      if (
        values !== undefined &&
        (!Array.isArray(values) ||
          values.length > 30 ||
          values.some(
            (value) => typeof value !== 'string' || value.length > 80,
          ))
      )
        throw new ApiError(
          400,
          'Preferences must be a short list of text values.',
        );

    if (updates.gender !== undefined && !genders.includes(updates.gender)) {
      throw new ApiError(400, 'Choose a valid gender profile.');
    }

    const result = await query<UserRow>(
      `UPDATE users
     SET name = $1,
         avatar_url = $2,
         style_preferences = $3,
         mood_preferences = $4,
         onboarding_complete = $5,
         gender = $6
     WHERE id = $7
     RETURNING *`,
      [
        updates.name?.trim() || current.name,
        Object.prototype.hasOwnProperty.call(updates, 'avatarUrl')
          ? (updates.avatarUrl ?? null)
          : current.avatar_url,
        Array.isArray(updates.stylePreferences)
          ? updates.stylePreferences
          : current.style_preferences,
        Array.isArray(updates.moodPreferences)
          ? updates.moodPreferences
          : current.mood_preferences,
        typeof updates.onboardingComplete === 'boolean'
          ? updates.onboardingComplete
          : current.onboarding_complete,
        updates.gender ?? current.gender,
        req.params.userId,
      ],
    );

    res.json({ user: toApiUser(result.rows[0]) });
  }),
);

router.get(
  '/users/:userId/wardrobe',
  asyncHandler(async (req, res) => {
    const result = await query<WardrobeItemRow>(
      'SELECT * FROM wardrobe_items WHERE user_id = $1 ORDER BY created_at DESC',
      [req.params.userId],
    );
    res.json({ items: result.rows.map(toApiWardrobeItem) });
  }),
);

router.post(
  '/users/:userId/wardrobe',
  asyncHandler(async (req, res) => {
    const { name, imageUri, category, color, style, season } =
      req.body as Record<string, string | undefined>;

    if (!name || !imageUri || !category || !color) {
      throw new ApiError(
        400,
        'name, imageUri, category, and color are required.',
      );
    }

    const result = await query<WardrobeItemRow>(
      `INSERT INTO wardrobe_items (user_id, name, image_uri, category, color, style, season)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
      [
        req.params.userId,
        name,
        imageUri,
        category,
        color,
        style ?? null,
        season ?? null,
      ],
    );

    res.status(201).json({ item: toApiWardrobeItem(result.rows[0]) });
  }),
);

router.patch(
  '/wardrobe/:itemId',
  asyncHandler(async (req, res) => {
    const { name, imageUri, category, color, style, season } =
      req.body as Record<string, string | undefined>;

    const currentResult = await query<WardrobeItemRow>(
      'SELECT * FROM wardrobe_items WHERE id = $1',
      [req.params.itemId],
    );
    const current = currentResult.rows[0];

    if (!current) {
      throw new ApiError(404, 'Wardrobe item not found.');
    }

    const result = await query<WardrobeItemRow>(
      `UPDATE wardrobe_items
     SET name = $1,
         image_uri = $2,
         category = $3,
         color = $4,
         style = $5,
         season = $6
     WHERE id = $7
     RETURNING *`,
      [
        name?.trim() || current.name,
        imageUri ?? current.image_uri,
        category ?? current.category,
        color?.trim() || current.color,
        Object.prototype.hasOwnProperty.call(req.body, 'style')
          ? (style ?? null)
          : current.style,
        Object.prototype.hasOwnProperty.call(req.body, 'season')
          ? (season ?? null)
          : current.season,
        req.params.itemId,
      ],
    );

    res.json({ item: toApiWardrobeItem(result.rows[0]) });
  }),
);

router.delete(
  '/wardrobe/:itemId',
  asyncHandler(async (req, res) => {
    const result = await query<WardrobeItemRow>(
      'DELETE FROM wardrobe_items WHERE id = $1 RETURNING *',
      [req.params.itemId],
    );
    if (!result.rows[0]) {
      throw new ApiError(404, 'Wardrobe item not found.');
    }
    res.json({ item: toApiWardrobeItem(result.rows[0]) });
  }),
);

router.get(
  '/users/:userId/outfits',
  asyncHandler(async (req, res) => {
    const result = await query<OutfitRow>(
      'SELECT * FROM outfits WHERE user_id = $1 ORDER BY created_at DESC',
      [req.params.userId],
    );
    res.json({ outfits: result.rows.map(toApiOutfit) });
  }),
);

router.post(
  '/users/:userId/outfits',
  asyncHandler(async (req, res) => {
    const { occasion, moods, items, signature, explanation, status, saved } =
      req.body as {
        occasion?: string;
        moods?: string[];
        items?: Array<{ id: string; category: string }>;
        signature?: string;
        explanation?: string;
        status?: 'recommended' | 'worn';
        saved?: boolean;
      };

    if (!occasion) {
      throw new ApiError(400, 'occasion is required.');
    }

    const result = await query<OutfitRow>(
      `INSERT INTO outfits (user_id, occasion, moods, items, signature, explanation, status, saved)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
      [
        req.params.userId,
        occasion,
        moods ?? [],
        JSON.stringify(items ?? []),
        signature || outfitSignature(items ?? []),
        explanation ?? null,
        status ?? 'recommended',
        saved ?? false,
      ],
    );

    res.status(201).json({ outfit: toApiOutfit(result.rows[0]) });
  }),
);

router.patch(
  '/outfits/:outfitId',
  asyncHandler(async (req, res) => {
    const updates = req.body as {
      saved?: boolean;
      status?: 'recommended' | 'worn';
    };
    if (updates.status && !['recommended', 'worn'].includes(updates.status)) {
      throw new ApiError(400, 'Outfit status must be recommended or worn.');
    }

    const result = await query<OutfitRow>(
      `UPDATE outfits
     SET saved = COALESCE($1, saved),
         status = COALESCE($2, status)
     WHERE id = $3
     RETURNING *`,
      [
        typeof updates.saved === 'boolean' ? updates.saved : null,
        updates.status ?? null,
        req.params.outfitId,
      ],
    );

    if (!result.rows[0]) {
      throw new ApiError(404, 'Outfit not found.');
    }
    res.json({ outfit: toApiOutfit(result.rows[0]) });
  }),
);
