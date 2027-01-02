CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`category_id` text,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`currency` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`note` text,
	`transfer_id` text,
	`deleted_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`,`currency`) REFERENCES `accounts`(`id`,`currency`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`,`type`) REFERENCES `categories`(`id`,`kind`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_type_check" CHECK("transactions"."type" IN ('income', 'expense', 'transfer_out', 'transfer_in')),
	CONSTRAINT "transactions_currency_check" CHECK("transactions"."currency" IN ('IDR', 'USD')),
	CONSTRAINT "transactions_amount_check" CHECK(typeof("transactions"."amount") = 'integer' AND "transactions"."amount" BETWEEN 1 AND 9007199254740991),
	CONSTRAINT "transactions_shape_check" CHECK(("transactions"."type" IN ('transfer_out', 'transfer_in') AND "transactions"."transfer_id" IS NOT NULL AND "transactions"."category_id" IS NULL) OR ("transactions"."type" IN ('income', 'expense') AND "transactions"."transfer_id" IS NULL AND "transactions"."category_id" IS NOT NULL)),
	CONSTRAINT "transactions_occurred_at_check" CHECK(typeof("transactions"."occurred_at") = 'integer'),
	CONSTRAINT "transactions_note_check" CHECK("transactions"."note" IS NULL OR (typeof("transactions"."note") = 'text' AND "transactions"."note" = trim("transactions"."note") AND length("transactions"."note") BETWEEN 1 AND 500))
);
--> statement-breakpoint
CREATE INDEX `transactions_occurred_at_desc_idx` ON `transactions` ("occurred_at" desc);--> statement-breakpoint
CREATE INDEX `transactions_account_id_idx` ON `transactions` (`account_id`);--> statement-breakpoint
CREATE INDEX `transactions_category_occurred_at_idx` ON `transactions` (`category_id`,`occurred_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_transfer_id_type_unique` ON `transactions` (`transfer_id`,`type`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_id_currency_unique` ON `accounts` (`id`,`currency`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_id_kind_unique` ON `categories` (`id`,`kind`);