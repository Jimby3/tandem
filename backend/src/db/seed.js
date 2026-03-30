import bcryptjs from 'bcryptjs';
import pool from '../config/database.js';

async function seed() {
  const users = [
    { username: 'Jimmy', pin: '4233' },
    { username: 'Jenna', pin: '6464' },
  ];

  for (const user of users) {
    const pinHash = await bcryptjs.hash(user.pin, 10);
    try {
      await pool.query(
        'INSERT INTO users (username, pin_hash) VALUES ($1, $2) ON CONFLICT (username) DO UPDATE SET pin_hash = $2',
        [user.username, pinHash]
      );
      console.log(`✓ User "${user.username}" created`);
    } catch (err) {
      console.error(`✗ Failed to create "${user.username}":`, err.message);
    }
  }

  console.log('Seed complete!');
  await pool.end();
}

seed();
