import { Component } from "react";

// A bug in one screen shows a message instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div role="alert" className="min-h-screen bg-paper flex items-center justify-center p-6">
        <div className="card p-6 text-center space-y-4 max-w-sm">
          <p className="font-display uppercase tracking-wider text-xl font-bold">Something broke</p>
          <p className="text-sm text-gray-600">Reload the app. If it keeps happening, note what you were doing.</p>
          <button type="button" className="btn-primary" onClick={() => window.location.assign("/")}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
