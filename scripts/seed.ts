// Creates the settings row, starter categories and the first admin account.
// Safe to run more than once. Usage: npm run db:seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, settings, users } from "@/db/schema";
import { normalizeBdPhone, slugify } from "@/lib/format";

const CATEGORIES: [name: string, keyword: string, icon: string][] = [
  ["Winter Clothing", "winter jacket", "🧥"],
  ["Women's Clothing", "women dress", "👗"],
  ["Men's Clothing", "men shirt", "👔"],
  ["Bags", "handbag", "👜"],
  ["Shoes", "sneakers shoes", "👟"],
  ["Watches", "watch", "⌚"],
  ["Jewelry", "jewelry necklace", "💍"],
  ["Beauty Products", "beauty makeup", "💄"],
  ["Baby Items", "baby kids clothes", "🍼"],
  ["Phone Accessories", "phone case charger", "📱"],
  ["Electronics", "electronic gadget", "🔌"],
  ["Home & Kitchen", "home kitchen storage", "🍳"],
  ["Sports & Fitness", "sport fitness yoga", "🏋️"],
  ["Office Supplies", "office stationery", "📎"],
  ["Toys", "toy kids", "🧸"],
  ["Eyewear", "glasses sunglasses", "🕶️"],
];

const NOTICE =
  "পণ্য বাংলাদেশে পৌঁছানোর পর প্রকৃত ওজন অনুযায়ী শিপিং চার্জ নির্ধারণ করা হবে। চায়নার ভেতরের ডেলিভারি চার্জ (যদি থাকে) আলাদাভাবে যোগ হবে। " +
  "ইলেকট্রনিক্স, কসমেটিক্স, ব্যাটারি ও ব্র্যান্ডের পণ্যে বিশেষ রেট প্রযোজ্য।";

async function main() {
  await db
    .insert(settings)
    .values({ id: 1, shippingNotice: NOTICE })
    .onDuplicateKeyUpdate({ set: { id: 1 } });
  console.log("✔ Settings row ready");

  const existing = await db.select({ slug: categories.slug }).from(categories);
  const have = new Set(existing.map((c) => c.slug));
  const toAdd = CATEGORIES.filter(([name]) => !have.has(slugify(name))).map(([name, keyword, icon], i) => ({
    name,
    slug: slugify(name),
    keyword,
    icon,
    sortOrder: (i + 1) * 10,
    showOnHome: i < 8,
  }));
  if (toAdd.length) await db.insert(categories).values(toAdd);
  console.log(`✔ Categories: ${toAdd.length} added, ${existing.length} already existed`);

  const phone = normalizeBdPhone(process.env.SEED_ADMIN_PHONE || "01700000000");
  const password = process.env.SEED_ADMIN_PASSWORD || "admin12345";
  if (!phone) throw new Error("SEED_ADMIN_PHONE must be a valid BD mobile number (01XXXXXXXXX).");
  const [admin] = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
  if (admin) {
    await db.update(users).set({ role: "ADMIN" }).where(eq(users.id, admin.id));
    console.log(`✔ Admin ${phone} already exists (role ensured)`);
  } else {
    await db.insert(users).values({ name: "Admin", phone, passwordHash: await bcrypt.hash(password, 10), role: "ADMIN" });
    console.log(`✔ Admin created → phone ${phone} / password ${password}  (change it after first login)`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("✖ Seed failed:", err);
  process.exit(1);
});
