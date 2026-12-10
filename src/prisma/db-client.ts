import type { Prisma } from '../generated/prisma/client.js';

/**
 * Client utilisable par les repositories : le PrismaService
 * ou le client d'une transaction en cours.
 */
export type DbClient = Prisma.TransactionClient;
