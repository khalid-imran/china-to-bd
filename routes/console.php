<?php

use Illuminate\Support\Facades\Schedule;

// Runs from ONE cron entry on the server (Hostinger hPanel → Advanced → Cron Jobs):
//   * * * * *  cd /home/<user>/domains/<site>/laravel && php artisan schedule:run >> /dev/null 2>&1
// Each category refresh costs 1 API call. --home = only the 8 home-page rows (8 calls a night), so the
// home page is always instant. On a bigger API plan, drop --home to refresh every category.
Schedule::command('products:sync --home')->dailyAt('03:30')->timezone('Asia/Dhaka')->withoutOverlapping();
