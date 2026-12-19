// CodeSentry Rule Pack entrypoint: Security (Pillar 08)
import securityRules from "./security.rules.mjs";
import securityGateRules from "./security-gate.mjs";

export const allSecurityRules = [...securityRules, ...securityGateRules];

export default allSecurityRules;
export { securityRules, securityGateRules };
