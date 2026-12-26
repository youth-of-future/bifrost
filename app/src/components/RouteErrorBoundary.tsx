import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { ErrorState } from "./ErrorState";

interface Props {
  children: ReactNode;
  /** Changing the key (the route path) clears a previous error, so navigating away recovers. */
  resetKey: string;
}
interface State {
  failed: boolean;
  chunk: boolean;
  key: string;
}

const CHUNK_RE = /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|Failed to fetch/i;

/** Production error handling (MVP closure, D-134): a page that fails to render, or whose code file cannot be loaded
 * (typically an open tab after a new release replaced the hashed files), shows a message and a reload button inside
 * the shell instead of a blank screen. Navigation keeps working. Planner data in this browser is not touched, and
 * nothing is sent anywhere. */
export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, chunk: false, key: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
    return { failed: true, chunk: CHUNK_RE.test(text) };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    // navigating to another page clears the error and tries again
    return props.resetKey !== state.key ? { failed: false, chunk: false, key: props.resetKey } : null;
  }

  componentDidCatch(_error: unknown, _info: ErrorInfo) {
    // intentionally silent: no telemetry or remote logging (no third-party requests)
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="ap-page">
        <ErrorState
          title={this.state.chunk ? "This page could not be loaded" : "This page could not be displayed"}
          message={
            (this.state.chunk
              ? "The planner may have been updated since this tab was opened. Reloading fetches the current version."
              : "Something went wrong while showing this page. Reloading usually fixes it; other pages still work from the menu.") +
            " Your planner records are stored in this browser and are not affected."
          }
          retryLabel="Reload"
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }
}
