ALTER TABLE `products` ADD `custom_title` varchar(500);--> statement-breakpoint
ALTER TABLE `products` ADD `fixed_price_bdt` int;--> statement-breakpoint
ALTER TABLE `products` ADD `markup_percent` decimal(5,2);--> statement-breakpoint
ALTER TABLE `products` ADD `weight_override_kg` decimal(8,3);--> statement-breakpoint
ALTER TABLE `products` ADD `is_hidden` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `is_featured` boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `products_featured_idx` ON `products` (`is_featured`,`updated_at`);