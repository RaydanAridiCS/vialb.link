ALTER TABLE "bio_buttons" ALTER COLUMN "link_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "kind" text DEFAULT 'link' NOT NULL;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "content" jsonb;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "layout" text DEFAULT 'classic' NOT NULL;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "highlight" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "thumbnail_media_id" uuid;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD CONSTRAINT "bio_buttons_thumbnail_media_id_media_id_fk" FOREIGN KEY ("thumbnail_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bio_buttons_thumbnail_idx" ON "bio_buttons" USING btree ("thumbnail_media_id") WHERE "bio_buttons"."thumbnail_media_id" is not null;--> statement-breakpoint
ALTER TABLE "bio_buttons" ADD CONSTRAINT "bio_buttons_link_check" CHECK (("bio_buttons"."kind" = 'link') = ("bio_buttons"."link_id" is not null));