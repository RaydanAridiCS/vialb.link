"use client";

import { Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** The page's address as a QR code to print or put on a screen. */
export function PageQrDialog({ handle }: { handle: string }) {
  // The handle is only here so a new address is not answered with the old picture.
  const src = (format: "svg" | "png", download = false) =>
    `/api/app/bio/qr?format=${format}&page=${handle}${download ? "&download=1" : ""}`;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <QrCode className="size-4" aria-hidden /> QR code
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>QR code for your page</DialogTitle>
          <DialogDescription>Opens @{handle}. If you change your handle, print a new one.</DialogDescription>
        </DialogHeader>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by this site, different for everyone */}
        <img
          src={src("svg")}
          alt={`QR code that opens @${handle}`}
          className="mx-auto w-full max-w-64 rounded-md border bg-white"
        />
        <div className="flex justify-center gap-2">
          <Button asChild size="sm">
            <a href={src("png", true)} download>
              <Download className="size-4" aria-hidden /> PNG
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={src("svg", true)} download>
              <Download className="size-4" aria-hidden /> SVG
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
