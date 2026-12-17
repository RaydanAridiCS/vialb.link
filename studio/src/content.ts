import { PICTURES } from "@/features/showcase/pictures";

/** What the videos and pictures say. Change it here; the layouts take any length that fits a phone. */
export const HOST = "vialb.link";

export const LONG_ADDRESS =
  "https://shop.example/collections/spring/stoneware/bowl-large-speckled?variant=40123984&ref=story&utm_source=instagram&utm_medium=social_bio&utm_campaign=spring-batch-2";

export const CODE = "bowls";

export const PREVIEW = {
  title: "The new batch is out",
  imageUrl: PICTURES.stoneware,
  message: "It's here!",
  answer: "Saving this one",
};

/** Invented numbers. Every picture that shows them says so. */
export const REPORT = {
  total: 3681,
  changePct: 14,
  values: [62, 70, 64, 88, 104, 96, 90, 122, 141, 133, 118, 150, 172, 166, 148, 181, 204, 190, 176, 212, 238],
  sources: [
    { name: "Instagram", clicks: 1480 },
    { name: "QR code", clicks: 904 },
    { name: "Newsletter", clicks: 611 },
    { name: "TikTok", clicks: 386 },
  ],
};
