/** Everything the app does, grouped by job. Plain text: keep each line true and checkable in the product. */
const GROUPS = [
  {
    title: "Links",
    items: [
      "Your own short codes, or generated ones",
      "Expiry dates, visit limits and passwords",
      "A page that shows the destination before people go",
      "Different destinations by device, country or A/B split",
      "Bulk import from CSV, folders and tags",
    ],
  },
  {
    title: "Sharing",
    items: [
      "A bio page at your own @handle",
      "QR codes in your colours, as SVG or PNG",
      "The title and image chat apps show for your link",
      "Public stats pages, only for links you choose",
    ],
  },
  {
    title: "Measuring",
    items: [
      "Sources, campaigns, countries, devices and hours",
      "Comparison with the period before",
      "Conversion goals reported by your own site",
      "Warnings when a destination stops working",
      "A weekly report by email",
    ],
  },
  {
    title: "Privacy and control",
    items: [
      "IP addresses are never stored",
      "No ad tags unless you add yours, and visitors are asked first",
      "Two-factor sign-in",
      "REST API, and export of everything you have",
      "Teams with owner, editor and viewer roles",
    ],
  },
] as const;

export function FeatureList() {
  return (
    <div className="mt-12 grid gap-x-12 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
      {GROUPS.map((group) => (
        <div key={group.title} className="border-t border-foreground pt-5">
          <h3 className="text-lg font-medium">{group.title}</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            {group.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
