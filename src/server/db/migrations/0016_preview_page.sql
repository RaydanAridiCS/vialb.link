ALTER TABLE "links" ADD COLUMN "preview_page" jsonb;--> statement-breakpoint
ALTER TABLE "links" ADD COLUMN "preview_media_id" uuid;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_preview_media_id_media_id_fk" FOREIGN KEY ("preview_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "links_preview_media_idx" ON "links" USING btree ("preview_media_id") WHERE "links"."preview_media_id" is not null;