CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`icon` text NOT NULL,
	`color` text,
	`is_default` integer DEFAULT 0 NOT NULL,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "categories_kind_check" CHECK("categories"."kind" IN ('income', 'expense')),
	CONSTRAINT "categories_name_check" CHECK("categories"."name" = trim("categories"."name") AND length("categories"."name") BETWEEN 1 AND 50),
	CONSTRAINT "categories_icon_check" CHECK(length(trim("categories"."icon")) > 0),
	CONSTRAINT "categories_is_default_check" CHECK(typeof("categories"."is_default") = 'integer' AND "categories"."is_default" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_kind_name_unique` ON `categories` (`kind`,`name`);