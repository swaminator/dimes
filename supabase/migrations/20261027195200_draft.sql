CREATE TABLE "claim_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"player_id" integer NOT NULL,
	"max_price" integer NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"filled_price" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "claim_orders_cycleId_teamId_playerId_unique" UNIQUE("cycle_id","team_id","player_id")
);
--> statement-breakpoint
ALTER TABLE "claim_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"league_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"budget" integer NOT NULL,
	"categories" text[] NOT NULL,
	"schedule_kind" text NOT NULL,
	"reveal_at" timestamp with time zone NOT NULL,
	"ticker_start_at" timestamp with time zone NOT NULL,
	"ticker_end_at" timestamp with time zone NOT NULL,
	"lock_at" timestamp with time zone NOT NULL,
	"priority" uuid[] NOT NULL,
	"settled_through" integer DEFAULT -1 NOT NULL,
	"locked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cycles_leagueId_number_unique" UNIQUE("league_id","number")
);
--> statement-breakpoint
ALTER TABLE "cycles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "dues" (
	"cycle_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"paid_at" timestamp with time zone,
	"marked_by" uuid,
	CONSTRAINT "dues_cycle_id_team_id_pk" PRIMARY KEY("cycle_id","team_id")
);
--> statement-breakpoint
ALTER TABLE "dues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pool_players" (
	"cycle_id" uuid NOT NULL,
	"player_id" integer NOT NULL,
	"tier" text NOT NULL,
	"value" real NOT NULL,
	"open_price" integer NOT NULL,
	"scouting" jsonb NOT NULL,
	"claimed_by_team" uuid,
	"price_paid" integer,
	"claimed_at" timestamp with time zone,
	"claim_method" text,
	CONSTRAINT "pool_players_cycle_id_player_id_pk" PRIMARY KEY("cycle_id","player_id")
);
--> statement-breakpoint
ALTER TABLE "pool_players" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "claim_orders" ADD CONSTRAINT "claim_orders_cycle_id_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_orders" ADD CONSTRAINT "claim_orders_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_cycle_id_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_marked_by_profiles_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_players" ADD CONSTRAINT "pool_players_cycle_id_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_players" ADD CONSTRAINT "pool_players_player_id_nba_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."nba_players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_players" ADD CONSTRAINT "pool_players_claimed_by_team_teams_id_fk" FOREIGN KEY ("claimed_by_team") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "claim_orders_cycle_id_status_index" ON "claim_orders" USING btree ("cycle_id","status");--> statement-breakpoint
CREATE INDEX "pool_players_claimed_by_team_index" ON "pool_players" USING btree ("claimed_by_team");