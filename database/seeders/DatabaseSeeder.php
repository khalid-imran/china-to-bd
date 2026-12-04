<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Setting;
use App\Models\User;
use App\Support\Text;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

/** Settings row, starter categories and the first admin account. Safe to run more than once. */
class DatabaseSeeder extends Seeder
{
    private const CATEGORIES = [
        ['Winter Clothing', 'winter jacket', '🧥'],
        ["Women's Clothing", 'women dress', '👗'],
        ["Men's Clothing", 'men shirt', '👔'],
        ['Bags', 'handbag', '👜'],
        ['Shoes', 'sneakers shoes', '👟'],
        ['Watches', 'watch', '⌚'],
        ['Jewelry', 'jewelry necklace', '💍'],
        ['Beauty Products', 'beauty makeup', '💄'],
        ['Baby Items', 'baby kids clothes', '🍼'],
        ['Phone Accessories', 'phone case charger', '📱'],
        ['Electronics', 'electronic gadget', '🔌'],
        ['Home & Kitchen', 'home kitchen storage', '🍳'],
        ['Sports & Fitness', 'sport fitness yoga', '🏋️'],
        ['Office Supplies', 'office stationery', '📎'],
        ['Toys', 'toy kids', '🧸'],
        ['Eyewear', 'glasses sunglasses', '🕶️'],
    ];

    private const NOTICE = 'পণ্য বাংলাদেশে পৌঁছানোর পর প্রকৃত ওজন অনুযায়ী শিপিং চার্জ নির্ধারণ করা হবে। চায়নার ভেতরের ডেলিভারি চার্জ (যদি থাকে) আলাদাভাবে যোগ হবে। '
        .'ইলেকট্রনিক্স, কসমেটিক্স, ব্যাটারি ও ব্র্যান্ডের পণ্যে বিশেষ রেট প্রযোজ্য।';

    public function run(): void
    {
        if (! DB::table('settings')->where('id', 1)->exists()) {
            DB::table('settings')->insert(['id' => 1, 'shipping_notice' => self::NOTICE]);
        }
        Setting::forgetCache();
        $this->command?->info('✔ Settings row ready');

        $have = Category::query()->pluck('slug')->all();
        $added = 0;
        foreach (self::CATEGORIES as $i => [$name, $keyword, $icon]) {
            $slug = Text::slugify($name);
            if (in_array($slug, $have, true)) {
                continue;
            }
            Category::query()->create([
                'name' => $name, 'slug' => $slug, 'keyword' => $keyword, 'icon' => $icon,
                'sort_order' => ($i + 1) * 10, 'show_on_home' => $i < 8, 'is_active' => true,
            ]);
            $added++;
        }
        Category::forgetCache();
        $this->command?->info("✔ Categories: {$added} added, ".count($have).' already existed');

        $phone = Text::bdPhone(config('store.seed_admin.phone'));
        $password = (string) config('store.seed_admin.password');
        if (! $phone) {
            throw new RuntimeException('SEED_ADMIN_PHONE must be a valid BD mobile number (01XXXXXXXXX).');
        }
        $admin = User::query()->where('phone', $phone)->first();
        if ($admin) {
            $admin->update(['role' => 'ADMIN']);
            $this->command?->info("✔ Admin {$phone} already exists (role ensured)");
        } else {
            User::query()->create(['name' => 'Admin', 'phone' => $phone, 'password_hash' => Hash::make($password), 'role' => 'ADMIN']);
            $this->command?->info("✔ Admin created → phone {$phone} / password {$password}  (change it after first login)");
        }
    }
}
