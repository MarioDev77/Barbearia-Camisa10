import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

export default {
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url))
};
