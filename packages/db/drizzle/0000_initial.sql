CREATE TYPE "public"."budget_measure" AS ENUM('credite_initiale', 'credite_definitive', 'angajamente', 'plati', 'cheltuieli_efective');--> statement-breakpoint
CREATE TYPE "public"."fetch_status" AS ENUM('ok', 'eroare', 'neschimbat');--> statement-breakpoint
CREATE TYPE "public"."uat_type" AS ENUM('judet', 'municipiu', 'oras', 'comuna', 'sector');--> statement-breakpoint
CREATE TABLE "budget_execution" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"institution_cui" text NOT NULL,
	"period_end" date NOT NULL,
	"functional_code" text NOT NULL,
	"economic_code" text NOT NULL,
	"funding_source" text,
	"measure" "budget_measure" NOT NULL,
	"amount" numeric(20, 2) NOT NULL,
	"currency" char(3) DEFAULT 'RON' NOT NULL,
	"fetch_id" uuid NOT NULL,
	CONSTRAINT "budget_execution_fact" UNIQUE NULLS NOT DISTINCT("institution_cui","period_end","functional_code","economic_code","funding_source","measure")
);
--> statement-breakpoint
CREATE TABLE "cofog_expenditure" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"geo" char(2) NOT NULL,
	"year" smallint NOT NULL,
	"sector" text NOT NULL,
	"cofog" text NOT NULL,
	"na_item" text NOT NULL,
	"unit" text NOT NULL,
	"value" numeric(20, 3),
	"flag" text,
	"fetch_id" uuid NOT NULL,
	CONSTRAINT "cofog_fact" UNIQUE("geo","year","sector","cofog","na_item","unit"),
	CONSTRAINT "year_range" CHECK ("cofog_expenditure"."year" between 1995 and 2100)
);
--> statement-breakpoint
CREATE TABLE "institutions" (
	"cui" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text,
	"siruta" integer,
	"parent_cui" text,
	"first_seen_fetch_id" uuid,
	CONSTRAINT "cui_digits" CHECK ("institutions"."cui" ~ '^[0-9]{2,10}$')
);
--> statement-breakpoint
CREATE TABLE "source_fetches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" text NOT NULL,
	"url" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" "fetch_status" NOT NULL,
	"http_status" smallint,
	"sha256" char(64),
	"bytes" integer,
	"content_type" text,
	"license" text NOT NULL,
	"storage_path" text,
	"parser_version" text NOT NULL,
	"error" text,
	CONSTRAINT "sha256_hex" CHECK ("source_fetches"."sha256" is null or "source_fetches"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "ok_has_hash" CHECK ("source_fetches"."status" <> 'ok' or "source_fetches"."sha256" is not null),
	CONSTRAINT "error_has_message" CHECK ("source_fetches"."status" <> 'eroare' or "source_fetches"."error" is not null)
);
--> statement-breakpoint
CREATE TABLE "uats" (
	"siruta" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" "uat_type" NOT NULL,
	"county_code" char(2) NOT NULL,
	"parent_siruta" integer,
	"population" integer,
	"population_year" smallint,
	CONSTRAINT "population_has_year" CHECK (("uats"."population" is null) = ("uats"."population_year" is null))
);
--> statement-breakpoint
ALTER TABLE "budget_execution" ADD CONSTRAINT "budget_execution_institution_cui_institutions_cui_fk" FOREIGN KEY ("institution_cui") REFERENCES "public"."institutions"("cui") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_execution" ADD CONSTRAINT "budget_execution_fetch_id_source_fetches_id_fk" FOREIGN KEY ("fetch_id") REFERENCES "public"."source_fetches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cofog_expenditure" ADD CONSTRAINT "cofog_expenditure_fetch_id_source_fetches_id_fk" FOREIGN KEY ("fetch_id") REFERENCES "public"."source_fetches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institutions" ADD CONSTRAINT "institutions_siruta_uats_siruta_fk" FOREIGN KEY ("siruta") REFERENCES "public"."uats"("siruta") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institutions" ADD CONSTRAINT "institutions_first_seen_fetch_id_source_fetches_id_fk" FOREIGN KEY ("first_seen_fetch_id") REFERENCES "public"."source_fetches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_execution_period_idx" ON "budget_execution" USING btree ("period_end","measure");--> statement-breakpoint
CREATE INDEX "source_fetches_source_idx" ON "source_fetches" USING btree ("source_id","fetched_at");--> statement-breakpoint
CREATE INDEX "uats_county_idx" ON "uats" USING btree ("county_code");