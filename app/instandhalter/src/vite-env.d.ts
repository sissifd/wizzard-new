/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GALLERY?: string;
  readonly VITE_FEATURE_DEMO_GOLDEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
