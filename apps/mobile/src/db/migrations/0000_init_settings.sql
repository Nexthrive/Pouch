CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`default_currency` text DEFAULT 'IDR' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "settings_single_row" CHECK("settings"."id" = 1),
	CONSTRAINT "settings_default_currency_check" CHECK("settings"."default_currency" IN ('IDR', 'USD'))
);
