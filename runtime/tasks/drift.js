'use strict';
// Plan drift (E12.6): worker deviations are logged, never gated. See core/protocols/plan_drift.md.

async function onDeviations(session, taskId, result, scope) {
  if (!result || !Array.isArray(result.deviations) || !result.deviations.length) return undefined;
  await session.state.update(require('./index').stateNameFor(scope), (cur) => {
    if (!cur.manifest) return cur;
    cur.deviations = [...(Array.isArray(cur.deviations) ? cur.deviations : []), { task: taskId, status: result.status, deviations: result.deviations, at: new Date().toISOString() }];
    return cur;
  });
  const next = result.status === 'done' ? 'Verify the task as usual if the result is acceptable' : 'The task is not done: unless it has run out of retries, retry it or change the plan';
  return `Deviation logged for task ${taskId}. No approval is needed: follow core/protocols/plan_drift.md. ${next}; if later tasks must change, update project-specs.md and call tasks_set with the revised manifest (verified tasks that did not change stay done).`;
}

module.exports = { onDeviations };
