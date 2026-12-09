CREATE TABLE `joints` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(64) NOT NULL,
	`minAngle` double NOT NULL,
	`maxAngle` double NOT NULL,
	`rangeConfigured` boolean NOT NULL DEFAULT false,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `joints_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(128) NOT NULL,
	`userId` int NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `shotAngles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shotId` int NOT NULL,
	`jointName` varchar(64) NOT NULL,
	`angle` double NOT NULL,
	`minAngle` double NOT NULL,
	`maxAngle` double NOT NULL,
	`inRange` boolean NOT NULL,
	CONSTRAINT `shotAngles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`shotDate` varchar(10) NOT NULL,
	`shotAt` timestamp NOT NULL DEFAULT (now()),
	`isSuccess` boolean NOT NULL,
	CONSTRAINT `shots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `openId` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `username` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(255);--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_username_unique` UNIQUE(`username`);--> statement-breakpoint
CREATE INDEX `joints_userId_idx` ON `joints` (`userId`);--> statement-breakpoint
CREATE INDEX `sessions_userId_idx` ON `sessions` (`userId`);--> statement-breakpoint
CREATE INDEX `shotAngles_shotId_idx` ON `shotAngles` (`shotId`);--> statement-breakpoint
CREATE INDEX `shots_user_date_idx` ON `shots` (`userId`,`shotDate`);