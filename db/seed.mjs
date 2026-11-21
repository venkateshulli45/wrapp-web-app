import bcrypt from "bcryptjs";

const staff = [
  {
    role: "owner",
    name: "Store Owner",
    email: "owner@wrrapwear.com",
    password: "owner12345",
    permissions: null,
  },
  {
    role: "app_admin",
    name: "Store Operations",
    email: "ops@wrrapwear.com",
    password: "ops12345",
    permissions: {
      products: true,
      inventory: true,
      orders: true,
      returns: true,
      customers: true,
      logistics: true,
    },
  },
];

export async function runSeed(db) {
  for (const person of staff) {
    const existing = await db.query(
      "SELECT id FROM wrapp.ww_users WHERE lower(email) = lower($1)",
      [person.email],
    );
    let userId = existing.rows[0]?.id;
    if (!userId) {
      const passwordHash = await bcrypt.hash(person.password, 10);
      const inserted = await db.query(
        `INSERT INTO wrapp.ww_users (role, full_name, email, password_hash, status)
         VALUES ($1, $2, $3, $4, 'active')
         RETURNING id`,
        [person.role, person.name, person.email, passwordHash],
      );
      userId = inserted.rows[0].id;
      console.log(`seeded ${person.email}`);
    }
    if (person.permissions) {
      await db.query(
        `INSERT INTO wrapp.ww_staff_permissions (
           user_id, can_products, can_inventory, can_orders, can_returns, can_customers, can_logistics
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id) DO NOTHING`,
        [
          userId,
          person.permissions.products,
          person.permissions.inventory,
          person.permissions.orders,
          person.permissions.returns,
          person.permissions.customers,
          person.permissions.logistics,
        ],
      );
    }
  }
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isDirectRun) {
  const { pool } = await import("./migrate.mjs");
  runSeed(pool)
    .then(() => pool.end())
    .catch(async (error) => {
      console.error(error.message);
      await pool.end();
      process.exit(1);
    });
}
