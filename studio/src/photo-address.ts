/** Takes the place of the site's own file (see webpack.mjs): here the photos are part of the bundle, as data. */
declare global {
  interface ImportMeta {
    webpackContext(folder: string, options: { regExp: RegExp }): (file: string) => string;
  }
}

const photos = import.meta.webpackContext("../../public/examples", { regExp: /\.webp$/ });

export function photoAddress(name: string): string {
  return photos(`./${name}.webp`);
}
