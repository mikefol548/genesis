CREATE TABLE `generation_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`region_id` text NOT NULL,
	`niche` text NOT NULL,
	`model` text NOT NULL,
	`response_id` text NOT NULL,
	`accepted` integer NOT NULL,
	`errors` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `inventions` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`name` text NOT NULL,
	`blueprint` text NOT NULL,
	`capabilities` text NOT NULL,
	`validated` integer NOT NULL,
	`validation_score` real NOT NULL,
	`integrated_at_tick` integer,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `populations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expedition_id` text NOT NULL,
	`region_id` text NOT NULL,
	`species_id` text NOT NULL,
	`tick` integer NOT NULL,
	`population` real NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `populations_species` ON `populations` (`species_id`,`tick`);--> statement-breakpoint
CREATE TABLE `protocol_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`protocol_id` text NOT NULL,
	`protocol_version` integer NOT NULL,
	`tick` integer NOT NULL,
	`negative` integer NOT NULL,
	`aggregate` text NOT NULL,
	`steps` text NOT NULL,
	`provenance` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `regions` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`name` text NOT NULL,
	`biome` text NOT NULL,
	`seed` integer NOT NULL,
	`discovered` integer DEFAULT 0 NOT NULL,
	`source` text NOT NULL,
	`definition_hash` text NOT NULL,
	`definition` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `species` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`region_id` text NOT NULL,
	`name` text NOT NULL,
	`genus` text NOT NULL,
	`niche` text NOT NULL,
	`diet` text NOT NULL,
	`population` real NOT NULL,
	`carrying_capacity` real NOT NULL,
	`parent_id` text,
	`generation` integer DEFAULT 0 NOT NULL,
	`source` text NOT NULL,
	`discovered` integer DEFAULT 0 NOT NULL,
	`morphology` text NOT NULL,
	`traits` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
