import { Prisma } from '../../generated/prisma/client.js';

/** Violation de contrainte unique (ex. email déjà utilisé). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
