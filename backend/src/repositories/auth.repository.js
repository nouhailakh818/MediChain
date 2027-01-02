import prisma from '../config/prisma.js'

// ==========================================
// SÉLECTION DES INFORMATIONS UTILISATEUR
// ==========================================

const userSelect = {
  id: true,
  email: true,
  role: true,
  isActive: true,

  doctor: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      specialty: true,
    },
  },

  patient: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
}

// ==========================================
// 1. RECHERCHER UN UTILISATEUR PAR EMAIL
// ==========================================

export async function findUserByEmail(email) {
  return prisma.user.findUnique({
    where: {
      email,
    },

    select: {
      ...userSelect,
      passwordHash: true,
    },
  })
}

// ==========================================
// 2. RECHERCHER UN UTILISATEUR PAR ID
// ==========================================

export async function findUserById(userId) {
  return prisma.user.findUnique({
    where: {
      id: userId,
    },

    select: userSelect,
  })
}

// ==========================================
// 3. ENREGISTRER UN REFRESH TOKEN
// ==========================================

export async function saveRefreshToken(
  { userId, tokenHash, expiresAt },
  db = prisma
) {
  return db.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },

    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revoked: true,
      createdAt: true,
    },
  })
}

// ==========================================
// 4. RECHERCHER UN REFRESH TOKEN
// ==========================================

export async function findRefreshToken(
  tokenHash,
  db = prisma
) {
  return db.refreshToken.findUnique({
    where: {
      tokenHash,
    },

    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revoked: true,

      user: {
        select: {
          id: true,
          role: true,
          isActive: true,
        },
      },
    },
  })
}

// ==========================================
// 5. RÉVOQUER UN REFRESH TOKEN
// ==========================================

export async function revokeRefreshToken(
  tokenHash,
  db = prisma
) {
  const result = await db.refreshToken.updateMany({
    where: {
      tokenHash,
      revoked: false,
    },

    data: {
      revoked: true,
    },
  })

  return result.count === 1
}

// ==========================================
// 6. RÉVOQUER TOUTES LES SESSIONS
// ==========================================

export async function revokeAllRefreshTokens(
  userId,
  db = prisma
) {
  const result = await db.refreshToken.updateMany({
    where: {
      userId,
      revoked: false,
    },

    data: {
      revoked: true,
    },
  })

  return result.count
}

// ==========================================
// 7. ROTATION DU REFRESH TOKEN
// ==========================================

export async function rotateRefreshToken({
  userId,
  oldTokenHash,
  newTokenHash,
  expiresAt,
}) {
  return prisma.$transaction(async (tx) => {
    const now = new Date()

    const result = await tx.refreshToken.updateMany({
      where: {
        userId,
        tokenHash: oldTokenHash,
        revoked: false,

        expiresAt: {
          gt: now,
        },

        user: {
          isActive: true,
        },
      },

      data: {
        revoked: true,
      },
    })

    // Token absent, expiré, révoqué ou utilisateur inactif
    if (result.count !== 1) {
      return null
    }

    return saveRefreshToken(
      {
        userId,
        tokenHash: newTokenHash,
        expiresAt,
      },
      tx
    )
  })
}

// ==========================================
// 8. ENREGISTRER UN JOURNAL D'AUDIT
// ==========================================

export async function createAuditLog(
  {
    userId = null,
    action,
    resourceType = 'AUTH',
    resourceId = null,
    result,
  },
  db = prisma
) {
  return db.auditLog.create({
    data: {
      userId,
      action,
      resourceType,
      resourceId,
      result,
    },

    select: {
      id: true,
      action: true,
      result: true,
      createdAt: true,
    },
  })
}