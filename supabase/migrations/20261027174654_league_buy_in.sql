ALTER TABLE "leagues" ADD COLUMN "buy_in" integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "leagues" ADD COLUMN "payment_info" text;--> statement-breakpoint
ALTER TABLE "leagues" ADD CONSTRAINT "leagues_buy_in_range" CHECK ("leagues"."buy_in" between 20 and 500);