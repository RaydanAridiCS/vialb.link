CREATE TABLE "bio_views" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bio_views_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"visitor_hash" text NOT NULL,
	"country" text,
	"referrer_host" text,
	"device_type" text DEFAULT 'other' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bio_views" ADD CONSTRAINT "bio_views_user_id_bio_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."bio_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bio_views_user_occurred_idx" ON "bio_views" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "bio_views_occurred_brin" ON "bio_views" USING brin ("occurred_at");