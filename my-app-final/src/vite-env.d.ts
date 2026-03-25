/// <reference types="vite/client" />

declare interface ImportMetaEnv {
  readonly VITE_OPENAI_API_KEY: string;
  // добавьте другие переменные окружения если нужно
}

declare interface ImportMeta {
  readonly env: ImportMetaEnv;
}
