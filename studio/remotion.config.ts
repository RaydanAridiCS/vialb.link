/** Settings for `remotion studio`. Rendering from scripts/render.mjs uses the same bundle override. */
import { Config } from "@remotion/cli/config";
import { withSite } from "./webpack.mjs";

Config.overrideWebpackConfig(withSite(process.cwd()));
Config.setCachingEnabled(false);
Config.setConcurrency(1);
Config.setOverwriteOutput(true);
