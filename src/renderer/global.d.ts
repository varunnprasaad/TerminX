import type { TerminXApi } from '../preload/index';

declare global {
  interface Window {
    terminx: TerminXApi;
  }
}

export {};
