# The interview session replaces the guided wizard for new drafts, behind a flag

New guided drafts use the Interview session, turned on by a feature flag. Resume uploads keep their own path, and drafts started in the Guided wizard keep opening there, so no saved customer work moves to a new flow. We chose this over rewriting the wizard in place because the interview changes how facts are recorded (ADR-0002), and mixing both models in one flow would leave old drafts in an unclear state.

## Consequences

Two guided paths exist until the flag is fully on and older drafts have been finished or moved. Removing the Guided wizard needs its own decision.
