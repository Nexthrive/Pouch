CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`currency` text NOT NULL,
	`initial_balance` integer DEFAULT 0 NOT NULL,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "accounts_type_check" CHECK("accounts"."type" IN ('cash', 'bank', 'ewallet', 'credit', 'other')),
	CONSTRAINT "accounts_currency_check" CHECK("accounts"."currency" IN ('IDR', 'USD')),
	CONSTRAINT "accounts_name_check" CHECK(length(trim("accounts"."name")) BETWEEN 1 AND 50),
	CONSTRAINT "accounts_initial_balance_check" CHECK(typeof("accounts"."initial_balance") = 'integer' AND "accounts"."initial_balance" BETWEEN -9007199254740991 AND 9007199254740991)
);
