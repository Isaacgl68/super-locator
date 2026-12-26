import { Component } from 'react';

/** Calls `onFail` when what is inside can't be loaded or drawn, and then shows nothing. */
export default class FailBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) {
    console.error('3D map:', error);
    this.props.onFail();
  }

  render() { return this.state.failed ? null : this.props.children; }
}
