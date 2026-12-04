const postsRepo = require('./../repository/postsRepo');
const commentsRepo = require('./../repository/commentsRepo');
const AppError = require('./../utils/AppError');

/**
 * Add a comment to a post: an ordered workflow, ALL CHECKS BEFORE ANY WRITE.
 */

// Step 1-2: checks only, no writes.
async function assertPostAcceptsComments(postId) {
  const post = await postsRepo.findById(postId);
  if (!post) {
    throw new AppError('Post not found', 404);
  }
  if (post.locked) {
    throw new AppError('Post is locked for new comments', 409);
  }
  return post;
}

exports.addComment = async (postId, userId, body) => {
  // 1-2. Validate first: nothing is written if either check fails.
  await assertPostAcceptsComments(postId);

  // 3. Insert the comment. The author is the authenticated user, never a body field.
  const comment = await commentsRepo.insert({ postId, authorId: userId, body });

  // 4. Keep the post's comment count in step with the new comment.
  await postsRepo.incrementCommentCount(postId);

  // 5. Return the created comment.
  return comment;
};
