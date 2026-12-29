import { Component, type ReactNode } from 'react'

/** The last safety net: if a page breaks, the student sees what to do instead of an empty screen. */
export default class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(error: Error) { console.error(error) }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="shell grid justify-items-start gap-4 py-14" role="alert">
        <h1 className="text-3xl font-extrabold">This page could not be shown</h1>
        <p>Your progress is safe. Load the page again. If that does not help, go back to the start.</p>
        <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-primary" onClick={() => location.reload()}>Load again</button><a className="btn" href="/">Start page</a></div>
      </main>
    )
  }
}
