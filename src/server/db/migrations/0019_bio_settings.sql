ALTER TABLE "bio_profiles" ADD COLUMN "seo_title" text;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD COLUMN "seo_description" text;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD COLUMN "noindex" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD COLUMN "redirect_block_id" uuid;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD CONSTRAINT "bio_profiles_redirect_block_id_bio_buttons_id_fk" FOREIGN KEY ("redirect_block_id") REFERENCES "public"."bio_buttons"("id") ON DELETE set null ON UPDATE no action;