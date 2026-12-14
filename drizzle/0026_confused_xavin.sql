ALTER TABLE `activity_logs` RENAME COLUMN "propertyid" TO "user_id";--> statement-breakpoint
ALTER TABLE `activity_logs` RENAME COLUMN "property_id" TO "user_name";--> statement-breakpoint
ALTER TABLE `activity_logs` RENAME COLUMN "action" TO "operation";--> statement-breakpoint
ALTER TABLE `activity_logs` RENAME COLUMN "details" TO "method";--> statement-breakpoint
ALTER TABLE `activity_logs` RENAME COLUMN "performed_by" TO "table_name";--> statement-breakpoint
DROP INDEX "dealeruserscrm_email_unique";--> statement-breakpoint
DROP INDEX "dealeruserscrm_cnic_number_unique";--> statement-breakpoint
DROP INDEX "dealeruserscrm_phone_number_unique";--> statement-breakpoint
DROP INDEX "leadcustomer_phone_unique";--> statement-breakpoint
DROP INDEX "meta_capi_logs_event_id_unique";--> statement-breakpoint
DROP INDEX "notifications_dedupe_key_unique";--> statement-breakpoint
ALTER TABLE `activity_logs` ALTER COLUMN "user_id" TO "user_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX `dealeruserscrm_email_unique` ON `dealeruserscrm` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `dealeruserscrm_cnic_number_unique` ON `dealeruserscrm` (`cnic_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `dealeruserscrm_phone_number_unique` ON `dealeruserscrm` (`phone_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `leadcustomer_phone_unique` ON `leadcustomer` (`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `meta_capi_logs_event_id_unique` ON `meta_capi_logs` (`event_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_dedupe_key_unique` ON `notifications` (`dedupe_key`);--> statement-breakpoint
ALTER TABLE `activity_logs` ALTER COLUMN "user_name" TO "user_name" text;--> statement-breakpoint
ALTER TABLE `activity_logs` ALTER COLUMN "created_at" TO "created_at" text NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_logs` ADD `path` text NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_logs` ADD `description` text NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_logs` ADD `ip_address` text;