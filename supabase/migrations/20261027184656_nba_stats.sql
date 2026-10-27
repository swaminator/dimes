CREATE TABLE "ingest_days" (
	"game_date" date PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"player_count" integer DEFAULT 0 NOT NULL,
	"error" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ingest_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "nba_players" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"team_id" integer,
	"team_abbr" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nba_players" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "nba_raw_responses" (
	"game_date" date NOT NULL,
	"source" text NOT NULL,
	"payload" jsonb NOT NULL,
	"row_count" integer NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nba_raw_responses_game_date_source_pk" PRIMARY KEY("game_date","source")
);
--> statement-breakpoint
ALTER TABLE "nba_raw_responses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "player_games" (
	"player_id" integer NOT NULL,
	"game_date" date NOT NULL,
	"team_abbr" text NOT NULL,
	"minutes" real NOT NULL,
	"stats" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_games_player_id_game_date_pk" PRIMARY KEY("player_id","game_date")
);
--> statement-breakpoint
ALTER TABLE "player_games" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "player_games" ADD CONSTRAINT "player_games_player_id_nba_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."nba_players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_games_game_date_index" ON "player_games" USING btree ("game_date");