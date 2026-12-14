export const stageSteps = [
  { at: 0, action: 'pause', title: 'The connection drops. The work continues.', body: 'ASHA uploads are paused. Every case will be saved on this device first.' },
  { at: 8000, action: 'maternal', title: 'A voice becomes structured information.', body: 'A synthetic maternal example fills the editable form. The rules explain RED.' },
  { at: 20000, action: 'risk', title: 'The reason stays visible.', body: 'Raised blood pressure, bleeding and reduced fetal movement trigger illustrative RED overrides.' },
  { at: 38000, action: 'save-red', title: 'Saved before a network call.', body: 'The first packet is committed to IndexedDB while uploads remain paused.' },
  { at: 48000, action: 'child', title: 'A second case. The same small packet.', body: 'A synthetic child with fast breathing is AMBER. Every suggested value remains editable.' },
  { at: 60000, action: 'save-amber', title: 'Two cases. No connection required.', body: 'Both packets are durable, with their actual UTF-8 sizes shown in the stack.' },
  { at: 70000, action: 'queue', title: 'Ready when the connection returns.', body: 'No audio or patient identity is stored. Only synthetic structured packets wait.' },
  { at: 82000, action: 'reconnect', title: 'A little data travels a long way.', body: 'Uploads resume. Packets cross the screen and join the doctor’s constellation.' },
  { at: 96000, action: 'dashboard', title: 'RED moves to the center.', body: 'The same priority order drives the list and the constellation. Counters measure the actual transfer.' },
  { at: 115000, action: 'red', title: 'A priority with an explanation.', body: 'The doctor selects the RED arrival and sees the triggered rules beside its measurements.' },
  { at: 125000, action: 'accept', title: 'The doctor takes the case.', body: 'Accepting the case starts the review. ASHA can see that it is being handled.' },
  { at: 132000, action: 'note', title: 'A clear next action.', body: 'The doctor adds a short review note requesting follow-up.' },
  { at: 140000, action: 'summary', title: 'From arrival to follow-up.', body: 'The doctor can accept the case, add a review note and record the next action. ASHA sees the update.' },
  { at: 145000, action: 'complete', title: 'The review is complete.', body: 'The case moves to Completed with a follow-up outcome. The saved summary remains available.' },
  { at: 155000, action: 'feedback', title: 'ASHA sees the outcome.', body: 'The worker receives the doctor’s status and follow-up request. Review completion is not clinical clearance.' },
  { at: 160000, action: 'close', title: 'Every voice finds its way.', body: 'Illustrative scores. Synthetic data only. GREEN is not clinical clearance.' }
]
export const stageDuration = 180000

export function runStage({ onStep, onFinish, onError, schedule = setTimeout, cancel = clearTimeout }) {
  let active = true, work = Promise.resolve()
  const timers = []
  const stop = () => { active = false; timers.forEach(cancel) }
  function queue(action) {
    work = work.then(() => active && action()).catch(error => { stop(); onError(error) })
  }
  for (const step of stageSteps) timers.push(schedule(() => queue(() => onStep(step)), step.at))
  timers.push(schedule(() => queue(() => { stop(); onFinish() }), stageDuration))
  return stop
}
