CREATE TABLE `categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`keyword` varchar(255) NOT NULL,
	`icon` varchar(16),
	`sort_order` int NOT NULL DEFAULT 0,
	`show_on_home` boolean NOT NULL DEFAULT true,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_slug_uq` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `order_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`status` varchar(20) NOT NULL,
	`note` varchar(500),
	`by_admin` boolean NOT NULL DEFAULT false,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `order_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`product_id` bigint unsigned NOT NULL,
	`title` varchar(500) NOT NULL,
	`image` varchar(600) NOT NULL,
	`sku_id` varchar(64),
	`sku_label` varchar(255) NOT NULL DEFAULT '',
	`quantity` int NOT NULL,
	`unit_cny` decimal(10,2) NOT NULL,
	`unit_bdt` int NOT NULL,
	`line_bdt` int NOT NULL,
	`source_url` varchar(600) NOT NULL,
	`vendor_id` varchar(128),
	`vendor_name` varchar(255),
	`weight_kg` decimal(8,3),
	CONSTRAINT `order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_no` varchar(24) NOT NULL,
	`user_id` int NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'PENDING_PAYMENT',
	`shipping_method` varchar(8) NOT NULL DEFAULT 'AIR',
	`ship_rate_per_kg` int NOT NULL,
	`cny_rate` decimal(8,3) NOT NULL,
	`markup_percent` decimal(5,2) NOT NULL,
	`customer_name` varchar(120) NOT NULL,
	`phone` varchar(20) NOT NULL,
	`district` varchar(60) NOT NULL,
	`address` varchar(500) NOT NULL,
	`note` varchar(500),
	`product_total` int NOT NULL,
	`advance_amount` int NOT NULL,
	`paid_amount` int NOT NULL DEFAULT 0,
	`china_local_fee` int NOT NULL DEFAULT 0,
	`weight_kg` decimal(8,3),
	`shipping_charge` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_order_no_uq` UNIQUE(`order_no`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`method` varchar(10) NOT NULL,
	`purpose` varchar(10) NOT NULL,
	`amount` int NOT NULL,
	`sender_number` varchar(20) NOT NULL DEFAULT '',
	`trx_id` varchar(64) NOT NULL,
	`status` varchar(10) NOT NULL DEFAULT 'PENDING',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`reviewed_at` datetime(3),
	CONSTRAINT `payments_id` PRIMARY KEY(`id`),
	CONSTRAINT `payments_method_trx_uq` UNIQUE(`method`,`trx_id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` bigint unsigned NOT NULL,
	`title` varchar(500) NOT NULL,
	`title_original` varchar(500),
	`main_image` varchar(600) NOT NULL,
	`price_cny` decimal(10,2) NOT NULL,
	`sold` int NOT NULL DEFAULT 0,
	`vendor_id` varchar(128),
	`vendor_name` varchar(255),
	`source_url` varchar(600) NOT NULL,
	`weight_kg` decimal(8,3),
	`min_order_qty` int NOT NULL DEFAULT 1,
	`detail` json,
	`detail_fetched_at` datetime(3),
	`fetched_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `search_cache` (
	`key` varchar(64) NOT NULL,
	`query` varchar(500) NOT NULL,
	`page` int NOT NULL,
	`total` int NOT NULL,
	`product_ids` json NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `search_cache_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` int NOT NULL DEFAULT 1,
	`site_name` varchar(100) NOT NULL DEFAULT 'ImportBD',
	`tagline` varchar(200) NOT NULL DEFAULT 'China wholesale, delivered to your door',
	`cny_rate` decimal(8,3) NOT NULL DEFAULT 17.5,
	`markup_percent` decimal(5,2) NOT NULL DEFAULT 10,
	`air_rate_per_kg` int NOT NULL DEFAULT 750,
	`air_rate_special_per_kg` int NOT NULL DEFAULT 1250,
	`sea_rate_per_kg` int NOT NULL DEFAULT 170,
	`sea_rate_special_per_kg` int NOT NULL DEFAULT 400,
	`sea_min_kg` int NOT NULL DEFAULT 100,
	`advance_percent` int NOT NULL DEFAULT 100,
	`min_order_bdt` int NOT NULL DEFAULT 0,
	`bkash_number` varchar(20) NOT NULL DEFAULT '',
	`nagad_number` varchar(20) NOT NULL DEFAULT '',
	`phone` varchar(30) NOT NULL DEFAULT '',
	`whatsapp` varchar(30) NOT NULL DEFAULT '',
	`email` varchar(120) NOT NULL DEFAULT '',
	`address_bd` varchar(300) NOT NULL DEFAULT '',
	`address_cn` varchar(300) NOT NULL DEFAULT '',
	`shipping_notice` text,
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`phone` varchar(20) NOT NULL,
	`email` varchar(190),
	`password_hash` varchar(100) NOT NULL,
	`role` varchar(16) NOT NULL DEFAULT 'CUSTOMER',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_phone_uq` UNIQUE(`phone`)
);
--> statement-breakpoint
ALTER TABLE `order_events` ADD CONSTRAINT `order_events_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `categories_active_sort_idx` ON `categories` (`is_active`,`sort_order`);--> statement-breakpoint
CREATE INDEX `order_events_order_created_idx` ON `order_events` (`order_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `order_items_order_idx` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `order_items_product_idx` ON `order_items` (`product_id`);--> statement-breakpoint
CREATE INDEX `orders_user_created_idx` ON `orders` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `orders_status_created_idx` ON `orders` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `orders_created_idx` ON `orders` (`created_at`);--> statement-breakpoint
CREATE INDEX `payments_order_idx` ON `payments` (`order_id`);--> statement-breakpoint
CREATE INDEX `payments_status_created_idx` ON `payments` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `products_updated_at_idx` ON `products` (`updated_at`);--> statement-breakpoint
CREATE INDEX `search_cache_expires_idx` ON `search_cache` (`expires_at`);