CREATE TABLE `meta_capi_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`customer_id` text NOT NULL,
	`event_name` text NOT NULL,
	`payload` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`retry_count` integer DEFAULT 0 NOT NULL,
	`error_message` text,
	`sent_at` text,
	`created_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meta_capi_logs_event_id_unique` ON `meta_capi_logs` (`event_id`);