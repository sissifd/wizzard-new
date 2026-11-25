/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GALLERY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
