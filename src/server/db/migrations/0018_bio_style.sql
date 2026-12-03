ALTER TABLE "bio_profiles" ADD COLUMN "avatar_media_id" uuid;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD COLUMN "background_media_id" uuid;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD COLUMN "style" jsonb;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD CONSTRAINT "bio_profiles_avatar_media_id_media_id_fk" FOREIGN KEY ("avatar_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bio_profiles" ADD CONSTRAINT "bio_profiles_background_media_id_media_id_fk" FOREIGN KEY ("background_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;