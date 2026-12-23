import { Component, type ReactNode } from 'react'

type Props = { resetKey: string; children: ReactNode }
type State = { failed: boolean; key: string }

/**
 * Catches an error while a screen is drawn, so one broken component shows a message and not an empty page.
 * The saved progress is not touched. A new address (resetKey) tries again.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, key: this.props.resetKey }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: Props, state: State) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="page">
        <div className="card" role="alert">
          <h1 className="step-title">המסך הזה לא נטען</h1>
          <p>אירעה תקלה בתצוגה. ההתקדמות שלך שמורה.</p>
          <button className="btn primary" onClick={() => location.reload()}>
            טעינה מחדש
          </button>{' '}
          <a className="btn" href="#/">
            לבית האקדמיה
          </a>
        </div>
      </main>
    )
  }
}
