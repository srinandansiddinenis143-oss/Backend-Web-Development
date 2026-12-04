// Post repository backed by PostgreSQL through Prisma.
// Same async contract as the old in-memory version, so the service and
// controller did not change: findAll, findById, create, update, remove.
const { Prisma } = require('@prisma/client');
const prisma = require('../db/prisma');

// Keep the API's response shape exactly as before: { id, title, body, authorId }.
const postFields = { id: true, title: true, body: true, authorId: true };

// Route params arrive as strings; anything that is not a positive integer
// cannot match a row, so treat it as "not found" instead of a 500.
function toId(id) {
  const value = Number(id);
  return Number.isInteger(value) && value > 0 ? value : null;
}

// P2025: the row to update or delete does not exist.
function isNotFound(error) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

async function findAll() {
  return prisma.post.findMany({ select: postFields, orderBy: { id: 'asc' } });
}

async function findById(id) {
  const postId = toId(id);
  if (postId === null) return null;
  return prisma.post.findUnique({ where: { id: postId }, select: postFields });
}

async function create(fields) {
  try {
    return await prisma.post.create({
      data: {
        title: fields.title,
        body: fields.body || '',
        authorId: Number(fields.authorId),
      },
      select: postFields,
    });
  } catch (error) {
    // P2003: authorId does not point at an existing user.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      const invalid = new Error('Author does not exist');
      invalid.statusCode = 422;
      throw invalid;
    }
    throw error;
  }
}

async function update(id, patch) {
  const postId = toId(id);
  if (postId === null) return null;

  // Only title and body are editable, same as the in-memory version.
  const data = {};
  if (patch.title !== undefined) data.title = patch.title;
  if (patch.body !== undefined) data.body = patch.body;

  try {
    return await prisma.post.update({ where: { id: postId }, data, select: postFields });
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

async function remove(id) {
  const postId = toId(id);
  if (postId === null) return false;

  try {
    await prisma.post.delete({ where: { id: postId } });
    return true;
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
}

module.exports = { findAll, findById, create, update, remove };
