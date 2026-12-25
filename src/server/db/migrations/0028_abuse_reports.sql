CREATE TABLE "abuse_reports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"link_id" uuid,
	"bio_user_id" text,
	"label" text NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"outcome" text,
	"closed_by" text,
	CONSTRAINT "abuse_reports_one_target" CHECK (num_nonnulls("abuse_reports"."link_id", "abuse_reports"."bio_user_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_link_id_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_bio_user_id_user_id_fk" FOREIGN KEY ("bio_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_closed_by_user_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "abuse_reports_link_idx" ON "abuse_reports" USING btree ("link_id");--> statement-breakpoint
CREATE INDEX "abuse_reports_bio_user_idx" ON "abuse_reports" USING btree ("bio_user_id");