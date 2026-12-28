import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "../shared/ui/ErrorBoundary.tsx";

/* 顶层 ErrorBoundary:App 渲染崩溃也落可恢复 UI,不白屏。 */
export function mountApp(root: HTMLElement): void {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <ErrorBoundary label="应用根">
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
