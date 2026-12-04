const repo = require('./../repository/postsRepo');
const AppError = require('./../utils/AppError');

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // a post may only be edited within 24h

exports.getAll = async () => repo.findAll();
exports.create = async ({ authorId, title, body }) => repo.insert({ authorId, title, body });

/**
 * Edit a post. Guards run in order, each throwing an AppError, before any write:
 *   1. the post must exist       -> 404
 *   2. only the author may edit  -> 403
 *   3. within the 24h edit window -> 403
 */
exports.editPost = async (postId, userId, changes) => {
  const post = await repo.findById(postId);
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  if (post.authorId !== userId) {
    throw new AppError('You can only edit your own post', 403);
  }

  if (Date.now() - post.createdAt > EDIT_WINDOW_MS) {
    throw new AppError('Post can no longer be edited', 403);
  }

  // Only editable fields reach the repository: a client can never change
  // authorId, createdAt, locked or commentCount through this endpoint.
  const allowed = {};
  if (changes.title !== undefined) allowed.title = changes.title;
  if (changes.body !== undefined) allowed.body = changes.body;

  return repo.update(postId, allowed);
};
