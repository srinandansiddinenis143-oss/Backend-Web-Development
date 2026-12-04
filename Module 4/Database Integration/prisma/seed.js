// Seeds the database with the same data the in-memory starter used.
// Run with: npm run prisma:seed   (safe to run more than once)
const prisma = require('../src/db/prisma');
const posts = require('../src/data/postSeed');

async function main() {
  await prisma.user.upsert({
    where: { email: 'author1@example.com' },
    update: {},
    create: { id: 1, name: 'Author One', email: 'author1@example.com' },
  });

  for (const post of posts) {
    await prisma.post.upsert({
      where: { id: post.id },
      update: {},
      create: post,
    });
  }

  // Explicit ids above do not advance the SERIAL counters; move them past the
  // seeded rows so the next normal insert does not collide.
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"User"', 'id'), (SELECT MAX(id) FROM "User"))`
  );
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Post"', 'id'), (SELECT MAX(id) FROM "Post"))`
  );
}

main()
  .then(() => console.log('Seed complete'))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
