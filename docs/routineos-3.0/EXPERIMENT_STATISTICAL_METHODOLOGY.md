# Within-person statistical methodology · assigned-mean-difference-v1

## Prespecified outcome

A date is a single observational unit. Let A and B be the nonmissing daily values grouped by **assigned** strategy, including days on which a different strategy was followed. The reported effect is mean(A) − mean(B). Fractions are daily percentages and their difference is in percentage points. Days have equal weight regardless of denominator. A pooled item proportion answers a different question.

Show the arm means, medians, counts, missingness, adherence and optional secondary mean. Adherence is followed-as-assigned divided by assigned, with unknown exposure counted separately. The exploratory adherent-only mean excludes unknown or different exposures and is vulnerable to selection bias. It cannot produce a recommendation. Missing observations never become measured zeros.

## Final analysis

The window must be closed and the experiment completed. Each randomized pair contains one A and one B. On fully observed pairs the mean of pair differences equals the daily arm-mean difference. A Fisher-style test of the sharp null of no effect at any assigned date swaps labels only within each pair. Hold outcomes at their dates. Let D be the sum of signed within-pair A minus B differences. Count sign patterns with absolute sum at least |D|, allowing 1e-8 arithmetic tolerance.

- Through 14 pairs, enumerate all 2^n patterns. The two-sided p-value is extreme / total.
- At 15–28 pairs, sample 8,192 independent masks with a separate fixed generator seed 8027001. Report (extreme + 1) / 8193, labeled sampled. Near the cutoff, Monte Carlo error can affect the decision.
- These are unconditional assignment probabilities. The order and coverage screens below only restrict which trials receive a test. A p-value is neither a probability that a routine works nor an effect interval.

No independent-sample normal approximation or confidence interval is displayed. Repeated days share a person, may be correlated, and may carry effects forward. Randomization preserves the pair structure and time positions under the sharp null. It cannot identify sustained benefit, remove selection after assignment, or guarantee generalization. Interpreting a direct strategy effect requires consistent measurement, adherence, no interference between days and no concurrent changes linked to strategy.

## Decision order

| Gate | Result |
|---|---|
| No observed outcomes | NO_RESULTS |
| Either arm below its prespecified minimum | INSUFFICIENT_OBSERVATIONS |
| Nonrandom allocation with minimum met | DESCRIPTIVE_RESULTS |
| Incomplete readings or adherence, deviations, interruptions, same-day activation, fewer than six pairs, or fewer than two of either order | PROTOCOL_LIMITATIONS |
| Absolute difference between mean A−B for AB and BA orders ≥ max(practical threshold, absolute overall difference) | PROTOCOL_LIMITATIONS |
| All pair differences zero | INCONCLUSIVE, no test |
| Valid randomized comparison, p ≤ 0.05 and absolute difference ≥ prespecified threshold | SUPPORTED_DIFFERENCE, higher arm available for review |
| Other valid comparison | INCONCLUSIVE |

The order screen is a conservative diagnostic for drift or carryover, not proof that neither exists. Small studies have coarse resolution. Six uniform pair signs give 2/64, while five give 2/32. These rules are product safeguards, not a power guarantee. Repeated trials or selective source corrections can bias interpretation. No test is run on a partial window, and a saved result cannot simply be retested. A genuine correction clears it. See the [engineering fixtures](PHASE_8_EVALUATION_REPORT.md).
