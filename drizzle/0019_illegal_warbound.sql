ALTER TABLE `users` ADD `role` text DEFAULT 'sales' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `permissions` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `receive_leads` integer DEFAULT 1 NOT NULL;