import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }
  static getDerivedStateFromError(err) {
    return { err };
  }
  componentDidCatch(err, info) {
    console.warn("ErrorBoundary caught:", err, info);
  }
  render() {
    if (this.state.err) {
      return this.props.fallback || (
        <div className="p-4 text-sm text-rose-600">Something went wrong loading this view.</div>
      );
    }
    return this.props.children;
  }
}
