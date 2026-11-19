import coreVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
const config = [...coreVitals, ...typescript];

export default config;
