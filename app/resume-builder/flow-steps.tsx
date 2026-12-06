const steps = ["Account", "Experience", "Preview", "Unlock", "Download"];

/**
 * Resume Builder progress bar. `accountPending` marks the Account step as not
 * done yet even when a later step is current: a guest works the intake before
 * saving with the email code, so Account must not show a check mark.
 */
export function FlowSteps({ current, accountPending = false }: { current: number; accountPending?: boolean }) {
  return (
    <nav className="rb-steps-bar" aria-label="Resume Builder progress">
      <ol className="rb-steps">
        {steps.map((step, index) => {
          const number = index + 1;
          const pending = accountPending && number === 1 && number < current;
          const state = pending ? "pending" : number < current ? "complete" : number === current ? "current" : "upcoming";
          return (
            <li className={`rb-step rb-step-${state}`} key={step} aria-current={state === "current" ? "step" : undefined}>
              <span aria-hidden="true">{state === "complete" ? "✓" : number}</span>
              <strong>{step}</strong>
              {state === "complete" ? <em className="rb-sr-only"> (completed)</em> : null}
              {state === "pending" ? <em className="rb-sr-only"> (not saved yet)</em> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
