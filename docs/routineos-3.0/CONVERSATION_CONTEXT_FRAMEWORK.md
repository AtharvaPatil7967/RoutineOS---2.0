# Conversation context

The existing owner-scoped conversation service lists up to 100 conversations and loads up to 120 ordered messages. The server reads at most six recent messages for context, checks the retention cutoff, and uses the most recent assistant receipt when valid. The default retention period is 30 days, with opportunistic cleanup on listing.

A receipt contains the previous workflow and normalized period, metric and scenario selection. Follow-ups re-read authorized sources. A study, exercise, distance or sleep target is selected by metric and week or month. Scenario positions refer to the current newest-first library. Changes to that order require confirming the intended scenario in Studio. Review a chart's timestamp before relying on a saved answer. Chat history records what was shown at the time.

Relative dates use the supplied civil date. Source-specific current services use UTC. Inputs such as “Replay yesterday” and “And today?” change the replay date. Unsupported references request a date or an explicit selection. Drafts cannot be repeated with a context follow-up. The provider receives at most the current question, date context and a list of allowable fact IDs. It never receives the stored conversation or raw tool output through the assistant path.
