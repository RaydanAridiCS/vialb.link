CREATE TABLE "bio_subscribers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"email" text NOT NULL,
	"consent_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bio_subscribers" ADD CONSTRAINT "bio_subscribers_user_id_bio_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."bio_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bio_subscribers_user_email_unique" ON "bio_subscribers" USING btree ("user_id","email");--> statement-breakpoint
CREATE INDEX "bio_subscribers_user_created_idx" ON "bio_subscribers" USING btree ("user_id","created_at");