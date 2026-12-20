CREATE TABLE `inbound_order_items` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_id` bigint unsigned NOT NULL,
	`sku_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`batch_no` varchar(64) NOT NULL DEFAULT '',
	`expiry_date` date,
	`quality_status` varchar(24) NOT NULL DEFAULT 'GOOD',
	`planned_qty` decimal(18,4) NOT NULL,
	`received_qty` decimal(18,4) NOT NULL DEFAULT '0.0000',
	CONSTRAINT `inbound_order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inbound_orders` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_no` varchar(64) NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`type` varchar(24) NOT NULL DEFAULT 'PURCHASE',
	`status` varchar(24) NOT NULL DEFAULT 'DRAFT',
	`supplier_name` varchar(128) NOT NULL DEFAULT '',
	`remark` varchar(255) NOT NULL DEFAULT '',
	`confirmed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `inbound_orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_inbound_order_no` UNIQUE(`order_no`)
);
--> statement-breakpoint
CREATE TABLE `inventory` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`sku_id` bigint unsigned NOT NULL,
	`batch_no` varchar(64) NOT NULL DEFAULT '',
	`expiry_date` date,
	`quality_status` varchar(24) NOT NULL DEFAULT 'GOOD',
	`on_hand_qty` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`locked_qty` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`available_qty` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`version` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `inventory_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_inventory_dim` UNIQUE(`warehouse_id`,`location_id`,`sku_id`,`batch_no`,`quality_status`)
);
--> statement-breakpoint
CREATE TABLE `inventory_txns` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`inventory_id` bigint unsigned NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`sku_id` bigint unsigned NOT NULL,
	`batch_no` varchar(64) NOT NULL DEFAULT '',
	`biz_type` varchar(24) NOT NULL,
	`biz_no` varchar(64) NOT NULL,
	`delta_on_hand` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`delta_locked` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`after_on_hand` decimal(18,4) NOT NULL,
	`after_locked` decimal(18,4) NOT NULL,
	`after_available` decimal(18,4) NOT NULL,
	`idempotency_key` varchar(128),
	`remark` varchar(255) NOT NULL DEFAULT '',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `inventory_txns_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_txn_idempotency` UNIQUE(`idempotency_key`)
);
--> statement-breakpoint
CREATE TABLE `locations` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`zone_id` bigint unsigned NOT NULL,
	`code` varchar(64) NOT NULL,
	`aisle` varchar(16) NOT NULL DEFAULT '',
	`rack` varchar(16) NOT NULL DEFAULT '',
	`level` varchar(16) NOT NULL DEFAULT '',
	`status` varchar(24) NOT NULL DEFAULT 'EMPTY',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `locations_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_locations_wh_code` UNIQUE(`warehouse_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `outbound_order_items` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_id` bigint unsigned NOT NULL,
	`sku_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned,
	`inventory_id` bigint unsigned,
	`batch_no` varchar(64) NOT NULL DEFAULT '',
	`quality_status` varchar(24) NOT NULL DEFAULT 'GOOD',
	`planned_qty` decimal(18,4) NOT NULL,
	`allocated_qty` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`shipped_qty` decimal(18,4) NOT NULL DEFAULT '0.0000',
	CONSTRAINT `outbound_order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `outbound_orders` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_no` varchar(64) NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`type` varchar(24) NOT NULL DEFAULT 'SALES',
	`status` varchar(24) NOT NULL DEFAULT 'DRAFT',
	`customer_name` varchar(128) NOT NULL DEFAULT '',
	`remark` varchar(255) NOT NULL DEFAULT '',
	`allocated_at` datetime(3),
	`completed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `outbound_orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_outbound_order_no` UNIQUE(`order_no`)
);
--> statement-breakpoint
CREATE TABLE `skus` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`sku_code` varchar(64) NOT NULL,
	`barcode` varchar(64) NOT NULL DEFAULT '',
	`name` varchar(128) NOT NULL,
	`spec` varchar(128) NOT NULL DEFAULT '',
	`category` varchar(64) NOT NULL DEFAULT '',
	`unit` varchar(16) NOT NULL DEFAULT 'PCS',
	`batch_managed` boolean NOT NULL DEFAULT false,
	`safety_stock` decimal(18,4) NOT NULL DEFAULT '0.0000',
	`attrs` json,
	`status` tinyint NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `skus_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_skus_code` UNIQUE(`sku_code`)
);
--> statement-breakpoint
CREATE TABLE `stocktake_order_items` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_id` bigint unsigned NOT NULL,
	`inventory_id` bigint unsigned NOT NULL,
	`system_qty` decimal(18,4) NOT NULL,
	`counted_qty` decimal(18,4) NOT NULL,
	`diff_qty` decimal(18,4) NOT NULL,
	CONSTRAINT `stocktake_order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stocktake_orders` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_no` varchar(64) NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'DRAFT',
	`remark` varchar(255) NOT NULL DEFAULT '',
	`completed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `stocktake_orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_stocktake_order_no` UNIQUE(`order_no`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`username` varchar(64) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`display_name` varchar(64) NOT NULL DEFAULT '',
	`role` varchar(24) NOT NULL DEFAULT 'OPERATOR',
	`status` tinyint NOT NULL DEFAULT 1,
	`last_login_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_users_username` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `warehouses` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`name` varchar(64) NOT NULL,
	`address` varchar(255) NOT NULL DEFAULT '',
	`status` tinyint NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `warehouses_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_warehouses_code` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `zones` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`warehouse_id` bigint unsigned NOT NULL,
	`code` varchar(32) NOT NULL,
	`name` varchar(64) NOT NULL,
	`type` varchar(24) NOT NULL DEFAULT 'STORAGE',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `zones_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_zones_wh_code` UNIQUE(`warehouse_id`,`code`)
);
--> statement-breakpoint
ALTER TABLE `inbound_order_items` ADD CONSTRAINT `inbound_order_items_order_id_inbound_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `inbound_orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inbound_order_items` ADD CONSTRAINT `inbound_order_items_sku_id_skus_id_fk` FOREIGN KEY (`sku_id`) REFERENCES `skus`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inbound_order_items` ADD CONSTRAINT `inbound_order_items_location_id_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inbound_orders` ADD CONSTRAINT `inbound_orders_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_location_id_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_sku_id_skus_id_fk` FOREIGN KEY (`sku_id`) REFERENCES `skus`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_txns` ADD CONSTRAINT `inventory_txns_inventory_id_inventory_id_fk` FOREIGN KEY (`inventory_id`) REFERENCES `inventory`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `locations` ADD CONSTRAINT `locations_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `locations` ADD CONSTRAINT `locations_zone_id_zones_id_fk` FOREIGN KEY (`zone_id`) REFERENCES `zones`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `outbound_order_items` ADD CONSTRAINT `outbound_order_items_order_id_outbound_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `outbound_orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `outbound_order_items` ADD CONSTRAINT `outbound_order_items_sku_id_skus_id_fk` FOREIGN KEY (`sku_id`) REFERENCES `skus`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `outbound_order_items` ADD CONSTRAINT `outbound_order_items_location_id_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `outbound_order_items` ADD CONSTRAINT `outbound_order_items_inventory_id_inventory_id_fk` FOREIGN KEY (`inventory_id`) REFERENCES `inventory`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `outbound_orders` ADD CONSTRAINT `outbound_orders_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stocktake_order_items` ADD CONSTRAINT `stocktake_order_items_order_id_stocktake_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `stocktake_orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stocktake_order_items` ADD CONSTRAINT `stocktake_order_items_inventory_id_inventory_id_fk` FOREIGN KEY (`inventory_id`) REFERENCES `inventory`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stocktake_orders` ADD CONSTRAINT `stocktake_orders_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `zones` ADD CONSTRAINT `zones_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_inbound_items_order` ON `inbound_order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_inbound_status` ON `inbound_orders` (`status`);--> statement-breakpoint
CREATE INDEX `idx_inventory_sku` ON `inventory` (`sku_id`);--> statement-breakpoint
CREATE INDEX `idx_inventory_loc` ON `inventory` (`location_id`);--> statement-breakpoint
CREATE INDEX `idx_txn_inventory` ON `inventory_txns` (`inventory_id`);--> statement-breakpoint
CREATE INDEX `idx_txn_biz_no` ON `inventory_txns` (`biz_no`);--> statement-breakpoint
CREATE INDEX `idx_txn_created_at` ON `inventory_txns` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_locations_zone` ON `locations` (`zone_id`);--> statement-breakpoint
CREATE INDEX `idx_outbound_items_order` ON `outbound_order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_outbound_status` ON `outbound_orders` (`status`);--> statement-breakpoint
CREATE INDEX `idx_skus_barcode` ON `skus` (`barcode`);--> statement-breakpoint
CREATE INDEX `idx_stocktake_items_order` ON `stocktake_order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_stocktake_status` ON `stocktake_orders` (`status`);