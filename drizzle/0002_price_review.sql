ALTER TABLE `products` ADD `held_price_cny` decimal(10,2);--> statement-breakpoint
ALTER TABLE `products` ADD `prev_price_cny` decimal(10,2);--> statement-breakpoint
ALTER TABLE `products` ADD `price_change_pending` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `price_changed_at` datetime(3);--> statement-breakpoint
CREATE INDEX `products_price_change_idx` ON `products` (`price_change_pending`,`price_changed_at`);