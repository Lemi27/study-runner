import { Component, type ReactNode } from "react";
import { Key } from "./ui";

type Props = { fallback: ReactNode; children: ReactNode };

class Boundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Leaves a gap where a decoration failed, instead of losing the page. */
export function Quietly({ children }: { children: ReactNode }) {
  return <Boundary fallback={null}>{children}</Boundary>;
}

/** Catches anything the pages don't, such as a part of the app not loading. */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <Boundary
      fallback={
        <div className="grid min-h-svh place-items-center p-8 text-center" role="alert">
          <div>
            <p className="shout text-3xl">Something broke</p>
            <p className="mt-3 text-lg">Check your connection, then open the app again. Your answers are kept.</p>
            <Key onClick={() => location.assign("/")} className="mt-6">
              Open again
            </Key>
          </div>
        </div>
      }
    >
      {children}
    </Boundary>
  );
}
