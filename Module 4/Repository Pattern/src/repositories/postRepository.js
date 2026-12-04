// Post repository: the ONLY module that knows how posts are stored.
// Services call these domain-named methods and never touch postStore directly,
// so swapping the in-memory array for a database later only changes this file.
const postStore = require('../data/postStore');

// Return copies so callers cannot change stored data by mutating a result.
function clone(post) {
  return post ? { ...post } : null;
}

function findAll() {
  return postStore.posts.map(clone);
}

function findById(id) {
  return clone(postStore.posts.find((post) => post.id === Number(id)));
}

function create({ title, body, authorId }) {
  const post = { id: postStore.nextId(), title, body, authorId };
  postStore.posts.push(post);
  return clone(post);
}

function update(id, changes) {
  const post = postStore.posts.find((item) => item.id === Number(id));
  if (!post) return null;
  if (changes.title !== undefined) post.title = changes.title;
  if (changes.body !== undefined) post.body = changes.body;
  return clone(post);
}

function remove(id) {
  const index = postStore.posts.findIndex((post) => post.id === Number(id));
  if (index === -1) return false;
  postStore.posts.splice(index, 1);
  return true;
}

module.exports = { findAll, findById, create, update, remove };
