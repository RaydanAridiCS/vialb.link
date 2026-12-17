import path from "node:path";
import { enableTailwind } from "@remotion/tailwind-v4";

/**
 * Lets the videos import the site's own components: "@/..." means the same as in the app. Those files would find the
 * app's copy of React, and two copies in one page do not work, so both use the one installed here.
 *
 * @param {string} studio Path of this folder. Passed in, because Remotion loads its settings file in a way that does
 *   not know where a module is.
 * @returns {import("@remotion/bundler").WebpackOverrideFn}
 */
export const withSite = (studio) => (current) => {
  const config = enableTailwind(current);
  const own = (name) => path.join(studio, "node_modules", name);
  return {
    ...config,
    module: {
      ...config.module,
      rules: [
        ...(config.module?.rules ?? []),
        // The example photos go into the bundle, so that no frame is taken before one has loaded.
        { include: path.resolve(studio, "../public/examples"), type: "asset/inline" },
      ],
    },
    resolve: {
      ...config.resolve,
      alias: {
        ...config.resolve?.alias,
        "@/features/showcase/photo-address$": path.resolve(studio, "src/photo-address.ts"),
        "@": path.resolve(studio, "../src"),
        "react/jsx-runtime": own("react/jsx-runtime.js"),
        "react/jsx-dev-runtime": own("react/jsx-dev-runtime.js"),
        react$: own("react"),
        "react-dom$": own("react-dom"),
      },
    },
  };
};
