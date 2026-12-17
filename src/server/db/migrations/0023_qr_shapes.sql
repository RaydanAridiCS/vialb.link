ALTER TABLE "links" ADD COLUMN "qr_shape" text DEFAULT 'square' NOT NULL;--> statement-breakpoint
ALTER TABLE "links" ADD COLUMN "qr_logo_media_id" uuid;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_qr_logo_media_id_media_id_fk" FOREIGN KEY ("qr_logo_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "links_qr_logo_media_idx" ON "links" USING btree ("qr_logo_media_id") WHERE "links"."qr_logo_media_id" is not null;