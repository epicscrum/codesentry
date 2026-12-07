// CodeSentry — Rules Index (aggregates every category pack)
import structure from "./structure/index.mjs";
import designSystem from "./designSystem/index.mjs";
import typeSafety from "./typeSafety/index.mjs";
import schemas from "./schemas/index.mjs";
import localization from "./localization/index.mjs";
import security from "./security/index.mjs";
import runtimeSafety from "./runtimeSafety/index.mjs";
import utility from "./utility/index.mjs";

export const allRules = Object.freeze({
  structure,
  designSystem,
  typeSafety,
  schemas,
  localization,
  security,
  runtimeSafety,
  utility,
});

export default allRules;
