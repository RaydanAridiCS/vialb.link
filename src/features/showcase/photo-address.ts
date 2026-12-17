/** Where the site serves an example photo. The videos in studio/ put their own version of this file in its place. */
export function photoAddress(name: string): string {
  return `/examples/${name}.webp`;
}
