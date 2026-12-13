CREATE TABLE `discoveries` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`title` text NOT NULL,
	`mechanism` text NOT NULL,
	`evidence_ids` text NOT NULL,
	`validated_at` integer NOT NULL,
	`sim_version` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `dossier_events` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`kind` text NOT NULL,
	`sequence` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`source_id` text NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`payload` text NOT NULL,
	`provenance` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dossier_expedition` ON `dossier_events` (`expedition_id`);--> statement-breakpoint
CREATE TABLE `evidence_references` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`hypothesis_id` text NOT NULL,
	`source_id` text NOT NULL,
	`source_kind` text NOT NULL,
	`stance` text NOT NULL,
	`note` text,
	FOREIGN KEY (`hypothesis_id`) REFERENCES `hypotheses`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `expeditions` (
	`id` text PRIMARY KEY NOT NULL,
	`seed` integer NOT NULL,
	`sim_version` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`started_at` integer NOT NULL,
	`saved_at` integer NOT NULL,
	`summary` text
);
--> statement-breakpoint
CREATE TABLE `experiment_definitions` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`parameters` text NOT NULL,
	`sim_version` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `experiment_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`sequence` integer NOT NULL,
	`timestamp` integer NOT NULL,
	`parameters` text NOT NULL,
	`measurements` text NOT NULL,
	`summary` text NOT NULL,
	`provenance` text NOT NULL,
	`hypothesis_id` text,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `runs_expedition` ON `experiment_runs` (`expedition_id`);--> statement-breakpoint
CREATE TABLE `hypotheses` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`question` text NOT NULL,
	`statement` text NOT NULL,
	`state` text DEFAULT 'open' NOT NULL,
	`created_at` integer NOT NULL,
	`discovery_id` text,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `locations` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`revealed` integer DEFAULT 0 NOT NULL,
	`discovery_state` text DEFAULT 'undiscovered' NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `measurements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` text,
	`observation_id` text,
	`key` text NOT NULL,
	`label` text NOT NULL,
	`value` real NOT NULL,
	`unit` text NOT NULL,
	`uncertainty` real,
	FOREIGN KEY (`run_id`) REFERENCES `experiment_runs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`observation_id`) REFERENCES `observations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `measurements_run_key` ON `measurements` (`run_id`,`key`);--> statement-breakpoint
CREATE TABLE `observations` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`sequence` integer NOT NULL,
	`timestamp` integer NOT NULL,
	`location_id` text NOT NULL,
	`location_name` text NOT NULL,
	`target_id` text NOT NULL,
	`target_name` text NOT NULL,
	`instrument` text NOT NULL,
	`measurements` text NOT NULL,
	`notes` text NOT NULL,
	`provenance` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `observations_expedition` ON `observations` (`expedition_id`);--> statement-breakpoint
CREATE TABLE `organisms` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`discovered` integer DEFAULT 0 NOT NULL,
	`payload` text,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_inventory` (
	`expedition_id` text PRIMARY KEY NOT NULL,
	`energy` integer NOT NULL,
	`capacity` integer NOT NULL,
	`resonance_scanner` integer DEFAULT 0 NOT NULL,
	`specimen_ids` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `research_dossiers` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`version` integer NOT NULL,
	`record_count` integer NOT NULL,
	`tokens_estimate` integer NOT NULL,
	`exported_at` integer NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `savant_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text,
	`response_id` text NOT NULL,
	`model` text NOT NULL,
	`context_mode` text NOT NULL,
	`context_tokens` integer NOT NULL,
	`context_records` integer NOT NULL,
	`input_tokens` integer NOT NULL,
	`output_tokens` integer NOT NULL,
	`reasoning_tokens` integer NOT NULL,
	`question` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `specimens` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`target_id` text NOT NULL,
	`target_name` text NOT NULL,
	`kind` text NOT NULL,
	`mass_g` real NOT NULL,
	`energy_cost` integer NOT NULL,
	`collected_at` integer NOT NULL,
	`provenance` text NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `technology_unlocks` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`technology` text NOT NULL,
	`discovery_id` text NOT NULL,
	`unlocked_at` integer NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `world_states` (
	`id` text PRIMARY KEY NOT NULL,
	`expedition_id` text NOT NULL,
	`tick` integer NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`expedition_id`) REFERENCES `expeditions`(`id`) ON UPDATE no action ON DELETE no action
);
