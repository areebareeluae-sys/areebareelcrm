DROP INDEX "dealeruserscrm_email_unique";--> statement-breakpoint
DROP INDEX "dealeruserscrm_cnic_number_unique";--> statement-breakpoint
DROP INDEX "dealeruserscrm_phone_number_unique";--> statement-breakpoint
DROP INDEX "leadcustomer_phone_unique";--> statement-breakpoint
ALTER TABLE `leadcustomer` ALTER COLUMN "status" TO "status" text NOT NULL DEFAULT 'new';--> statement-breakpoint
CREATE UNIQUE INDEX `dealeruserscrm_email_unique` ON `dealeruserscrm` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `dealeruserscrm_cnic_number_unique` ON `dealeruserscrm` (`cnic_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `dealeruserscrm_phone_number_unique` ON `dealeruserscrm` (`phone_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `leadcustomer_phone_unique` ON `leadcustomer` (`phone`);