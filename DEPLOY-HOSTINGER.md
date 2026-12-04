# Deploy to Hostinger shared hosting

Works on Hostinger **Premium** or **Business** web hosting (they include SSH, Composer, PHP 8.2+,
MySQL and cron). Any cPanel host with SSH works the same way.

The server only runs PHP. The Vue/CSS files are built on your PC and uploaded in `public/build`.

## 1. Prepare on your PC

```bash
npm run build          # makes public/build
git add -A && git commit -m "Build"   # public/build is committed on purpose
```

## 2. Create the database

hPanel → **Databases → MySQL Databases** → create a database and user. Note the
database name, user and password (they look like `u123456789_store`).

## 3. Upload the code

Easiest with SSH (hPanel → **Advanced → SSH Access**, enable it and note the command):

```bash
ssh -p 65002 u123456789@your-server-ip
cd ~/domains/yourdomain.com
git clone https://github.com/<you>/china-to-bd-laravel.git laravel
#   (or upload a zip with hPanel → File Manager and extract it to ~/domains/yourdomain.com/laravel)
cd laravel
composer install --no-dev --optimize-autoloader
cp .env.example .env
nano .env
```

In `.env` set at least:

```
APP_ENV=production
APP_DEBUG=false
APP_URL=https://yourdomain.com
DB_DATABASE=u123456789_store
DB_USERNAME=u123456789_store
DB_PASSWORD=********
RAPIDAPI_KEY=********
PRODUCT_PROVIDER=otapi
SEED_ADMIN_PHONE=01XXXXXXXXX
SEED_ADMIN_PASSWORD=a-strong-password
```

Then:

```bash
php artisan key:generate
php artisan migrate --force --seed
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

## 4. Point the domain at `laravel/public`

Hostinger serves `~/domains/yourdomain.com/public_html`. Replace it with a link to Laravel's
`public` folder (one time, over SSH):

```bash
cd ~/domains/yourdomain.com
mv public_html public_html_old
ln -s laravel/public public_html
```

No SSH? Upload the **whole project into `public_html`** instead — the `.htaccess` in the project
root sends every request to `public/` and blocks access to `.env`, `vendor/` and the other folders.

## 5. Cron (nightly product refresh)

hPanel → **Advanced → Cron Jobs** → add, every minute:

```
cd /home/u123456789/domains/yourdomain.com/laravel && php artisan schedule:run >> /dev/null 2>&1
```

It refreshes the 8 home-page categories at 03:30 (Dhaka time) = 8 API calls a night, and clears
old search pages. Change it in `routes/console.php`.

## 6. Check

- Open the site → home page loads. Sign in at `/login` with the admin phone/password → `/admin`.
- Admin dashboard shows **● 1688 API online**. If it says offline, check `RAPIDAPI_KEY` and run
  `php artisan config:cache` again (needed after every `.env` change).
- Image search needs the public `https://` address in `APP_URL` (the API downloads the photo).
- **Settings**: enter the bKash/Nagad numbers, phone, WhatsApp, CNY rate and markup.

## Updating later

```bash
# on your PC
npm run build && git commit -am "..." && git push
# on the server
cd ~/domains/yourdomain.com/laravel
git pull
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

## Notes

- Logs: `storage/logs/laravel-YYYY-MM-DD.log` (kept 14 days).
- Uploaded search photos: `storage/app/uploads` (safe to delete old ones).
- Sessions and cache are files in `storage/framework` — no Redis needed.
- Free SSL: hPanel → **Security → SSL**, then keep `APP_URL` on `https://`.
- Back up the database: hPanel → **Databases → Backups** (or `mysqldump` over SSH).
