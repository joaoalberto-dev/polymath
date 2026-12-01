import { ESM_CDN } from "@/lib/compile-module";

const REACT_VERSION = "19.3.0";

const react = `${ESM_CDN}/react@${REACT_VERSION}`;
const reactDom = `${ESM_CDN}/react-dom@${REACT_VERSION}`;

export const IMPORT_MAP: Record<string, string> = {
  react: react,
  "react/jsx-runtime": `${react}/jsx-runtime`,
  "react/jsx-dev-runtime": `${react}/jsx-dev-runtime`,
  "react-dom": `${reactDom}?external=react`,
  "react-dom/client": `${reactDom}/client?external=react`,
};
