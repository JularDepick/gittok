import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "../shared/ui/ErrorBoundary.tsx";
import { applyTheme, loadThemePreference } from "../shared/theme/theme.ts";
import { migrateLegacyStorage } from "../data/user/user-storage.ts";
import { loadUserState } from "../data/user/user-state.ts";
import { loadAllSnapshots } from "../shared/storage/snapshots.ts";
import { loadDataDateInfo } from "../shared/data-date.ts";

/* 顶层 ErrorBoundary:App 渲染崩溃也落可恢复 UI,不白屏。 */
export async function mountApp(root: HTMLElement): Promise<void> {
  await migrateLegacyStorage();
  applyTheme(loadThemePreference());
  const initialUserState = await loadUserState();
  const initialSnapshots = await loadAllSnapshots();
  const dataDateInfo = await loadDataDateInfo().catch(() => ({ dataDateText: "" }));
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <ErrorBoundary label="应用根">
        <App initialSnapshots={initialSnapshots} initialUserState={initialUserState} dataDateInfo={dataDateInfo} />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
