# Deploy to a Hostinger VPS (Ubuntu 24.04)

These steps are for a fresh Hostinger KVM VPS with Ubuntu 24.04. The smallest plan (KVM 1) is enough to start. Replace `example.com` with the real domain and point its DNS **A record** to the VPS IP first.

## 1. Server packages

```bash
ssh root@YOUR_VPS_IP
apt update && apt upgrade -y
apt install -y nginx mysql-server git ufw
# Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
npm install -g pm2
# Firewall
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw --force enable
```

## 2. Database

```bash
mysql_secure_installation          # answer Y to the prompts
mysql -u root
```
```sql
CREATE DATABASE china_to_bd CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'china_app'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT ALL PRIVILEGES ON china_to_bd.* TO 'china_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## 3. App

```bash
mkdir -p /var/www && cd /var/www
git clone https://github.com/YOUR_ACCOUNT/china-to-bd.git   # or upload the folder with SFTP
cd china-to-bd
cp .env.example .env
nano .env
```

Set at least:
```
DATABASE_URL="mysql://china_app:a-strong-password@127.0.0.1:3306/china_to_bd"
AUTH_SECRET="<long random string>"
SITE_URL="https://example.com"
PRODUCT_PROVIDER="otapi"
RAPIDAPI_KEY="<your key>"
SEED_ADMIN_PHONE="01XXXXXXXXX"
SEED_ADMIN_PASSWORD="<strong password>"
```

Then:
```bash
npm ci
npm run db:migrate
npm run db:seed
npm run build
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup        # run the command it prints, so the app starts after a reboot
npm run sync       # fill categories with products
```

## 4. Nginx + HTTPS

```bash
cp deploy/nginx.conf /etc/nginx/sites-available/china-to-bd
nano /etc/nginx/sites-available/china-to-bd      # set server_name to your domain
ln -s /etc/nginx/sites-available/china-to-bd /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

apt install -y certbot python3-certbot-nginx
certbot --nginx -d example.com -d www.example.com
```

Check it: `curl https://example.com/api/health` should return `{"ok":true,...}`.

## 5. Scheduled jobs (cron)

```bash
crontab -e
```
```cron
# Refresh category products every 6 hours
0 */6 * * * cd /var/www/china-to-bd && /usr/bin/npm run sync >> /var/log/china-to-bd-sync.log 2>&1
# Nightly database backup, keep 14 days
30 3 * * * mysqldump --single-transaction china_to_bd | gzip > /root/backups/china_to_bd-$(date +\%F).sql.gz && find /root/backups -name '*.sql.gz' -mtime +14 -delete
```
Create the backup folder once: `mkdir -p /root/backups`. Copy backups off the server regularly, for example to Google Drive.

## Updating the site

```bash
cd /var/www/china-to-bd
git pull
npm ci
npm run db:migrate
npm run build
pm2 reload china-to-bd
```

## Useful commands

| Task | Command |
| --- | --- |
| App logs | `pm2 logs china-to-bd` |
| Restart | `pm2 restart china-to-bd` |
| Status / memory | `pm2 status` |
| Nginx errors | `tail -f /var/log/nginx/error.log` |

## Notes

- Run **one** PM2 instance (as in `ecosystem.config.cjs`). The Next.js data cache is per process, and admin changes refresh it instantly only in a single process. One Node process on a VPS handles plenty of traffic for this site.
- The server can stay on Bangladesh time. The app forces UTC on every database connection, so timestamps are always correct.
- Image-search uploads are stored in `storage/uploads/`. Clean it occasionally: `find storage/uploads -mtime +7 -delete`.
